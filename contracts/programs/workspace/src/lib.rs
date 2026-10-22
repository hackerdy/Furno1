use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{
    self, BurnChecked, Mint, TokenAccount, TokenInterface, TransferChecked,
};

declare_id!("HwtE8gt2dbEMag4Z6ZdRhf5L81VZvdJzikWBDdmRRR95");

pub const MAX_NAME_LEN: usize = 32;
pub const MAX_SYMBOL_LEN: usize = 10;
pub const MAX_DESCRIPTION_LEN: usize = 200;
pub const MAX_IMAGE_URI_LEN: usize = 200;
pub const MAX_REWARD_BPS: u32 = 100_000;
pub const BPS_DENOMINATOR: u128 = 10_000;

#[program]
pub mod workspace {
    use super::*;

    pub fn initialize_config(ctx: Context<InitializeConfig>) -> Result<()> {
        let authority_key = ctx.accounts.authority.key();

        let config = &mut ctx.accounts.config;
        config.bump = ctx.bumps.config;
        config.authority = authority_key;
        config.is_active = true;
        config.is_paused = false;
        config.version = 1;

        let global = &mut ctx.accounts.global;
        global.authority = authority_key;
        global.pool_count = 0;
        global.bump = ctx.bumps.global;
        Ok(())
    }

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let global = &mut ctx.accounts.global;
        global.authority = ctx.accounts.authority.key();
        global.pool_count = 0;
        global.bump = ctx.bumps.global;
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn create_pool(
        ctx: Context<CreatePool>,
        name: String,
        symbol: String,
        description: String,
        image_uri: String,
        reward_bps: u32,
        deposit_amount: u64,
        min_burn: u64,
        max_burn_per_wallet: u64,
        start_time: i64,
        end_time: i64,
    ) -> Result<()> {
        require!(name.len() <= MAX_NAME_LEN, ErrorCode::NameTooLong);
        require!(symbol.len() <= MAX_SYMBOL_LEN, ErrorCode::SymbolTooLong);
        require!(description.len() <= MAX_DESCRIPTION_LEN, ErrorCode::DescriptionTooLong);
        require!(image_uri.len() <= MAX_IMAGE_URI_LEN, ErrorCode::ImageUriTooLong);
        require!(reward_bps <= MAX_REWARD_BPS, ErrorCode::InvalidRewardBps);
        if reward_bps > 0 {
            require!(deposit_amount > 0, ErrorCode::DepositRequired);
        }
        if max_burn_per_wallet > 0 {
            require!(min_burn <= max_burn_per_wallet, ErrorCode::InvalidLimits);
        }

        let now = Clock::get()?.unix_timestamp;
        let start = if start_time == 0 { now } else { start_time };
        if end_time != 0 {
            require!(end_time > start.max(now), ErrorCode::InvalidTimeWindow);
        }

        let decimals = ctx.accounts.mint.decimals;
        if deposit_amount > 0 {
            token_interface::transfer_checked(
                CpiContext::new(
                    ctx.accounts.token_program.to_account_info(),
                    TransferChecked {
                        from: ctx.accounts.creator_token_account.to_account_info(),
                        mint: ctx.accounts.mint.to_account_info(),
                        to: ctx.accounts.vault.to_account_info(),
                        authority: ctx.accounts.creator.to_account_info(),
                    },
                ),
                deposit_amount,
                decimals,
            )?;
        }

        let pool_id = ctx.accounts.global.pool_count;
        let pool = &mut ctx.accounts.pool;
        pool.pool_id = pool_id;
        pool.creator = ctx.accounts.creator.key();
        pool.mint = ctx.accounts.mint.key();
        pool.vault = ctx.accounts.vault.key();
        pool.token_program = ctx.accounts.token_program.key();
        pool.decimals = decimals;
        pool.name = name;
        pool.symbol = symbol;
        pool.description = description;
        pool.image_uri = image_uri;
        pool.reward_bps = reward_bps;
        pool.total_deposited = deposit_amount;
        pool.reward_available = deposit_amount;
        pool.pending_rewards = 0;
        pool.total_burned = 0;
        pool.total_claimed = 0;
        pool.min_burn = min_burn;
        pool.max_burn_per_wallet = max_burn_per_wallet;
        pool.start_time = start;
        pool.end_time = end_time;
        pool.participants = 0;
        pool.burn_count = 0;
        pool.is_closed = false;
        pool.created_at = now;
        pool.bump = ctx.bumps.pool;
        pool.vault_bump = ctx.bumps.vault;

        let global = &mut ctx.accounts.global;
        global.pool_count = pool_id.checked_add(1).ok_or(ErrorCode::MathOverflow)?;

        msg!("furno:create:{}", pool_id);
        Ok(())
    }

    pub fn top_up(ctx: Context<TopUp>, amount: u64) -> Result<()> {
        require!(!ctx.accounts.pool.is_closed, ErrorCode::PoolClosed);
        require!(amount > 0, ErrorCode::ZeroAmount);
        let total_deposited = ctx
            .accounts
            .pool
            .total_deposited
            .checked_add(amount)
            .ok_or(ErrorCode::MathOverflow)?;
        let reward_available = ctx
            .accounts
            .pool
            .reward_available
            .checked_add(amount)
            .ok_or(ErrorCode::MathOverflow)?;

        token_interface::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                TransferChecked {
                    from: ctx.accounts.creator_token_account.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.creator.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.mint.decimals,
        )?;

        let pool = &mut ctx.accounts.pool;
        pool.total_deposited = total_deposited;
        pool.reward_available = reward_available;
        Ok(())
    }

    pub fn burn(ctx: Context<Burn>, amount: u64) -> Result<()> {
        let pool = &ctx.accounts.pool;
        let position = &ctx.accounts.position;
        let now = Clock::get()?.unix_timestamp;

        require!(!pool.is_closed, ErrorCode::PoolClosed);
        require!(now >= pool.start_time, ErrorCode::PoolNotStarted);
        require!(pool.end_time == 0 || now < pool.end_time, ErrorCode::PoolEnded);
        require!(amount > 0, ErrorCode::ZeroAmount);
        require!(amount >= pool.min_burn, ErrorCode::BelowMinBurn);

        let user_total = position
            .total_burned
            .checked_add(amount)
            .ok_or(ErrorCode::MathOverflow)?;
        if pool.max_burn_per_wallet > 0 {
            require!(user_total <= pool.max_burn_per_wallet, ErrorCode::WalletLimitExceeded);
        }

        let reward_wide = (amount as u128)
            .checked_mul(pool.reward_bps as u128)
            .ok_or(ErrorCode::MathOverflow)?
            .checked_div(BPS_DENOMINATOR)
            .ok_or(ErrorCode::MathOverflow)?;
        let reward = u64::try_from(reward_wide).map_err(|_| ErrorCode::MathOverflow)?;
        require!(reward <= pool.reward_available, ErrorCode::InsufficientRewards);

        let is_new = position.burn_count == 0 && position.user == Pubkey::default();
        let decimals = pool.decimals;

        token_interface::burn_checked(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                BurnChecked {
                    mint: ctx.accounts.mint.to_account_info(),
                    from: ctx.accounts.user_token_account.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            amount,
            decimals,
        )?;

        let pool_key = ctx.accounts.pool.key();
        let user_key = ctx.accounts.user.key();

        let position = &mut ctx.accounts.position;
        if is_new {
            position.pool = pool_key;
            position.user = user_key;
            position.bump = ctx.bumps.position;
        }
        position.total_burned = user_total;
        position.total_earned = position
            .total_earned
            .checked_add(reward)
            .ok_or(ErrorCode::MathOverflow)?;
        position.burn_count = position.burn_count.checked_add(1).ok_or(ErrorCode::MathOverflow)?;
        position.last_burn_at = now;

        let pool = &mut ctx.accounts.pool;
        if is_new {
            pool.participants = pool.participants.checked_add(1).ok_or(ErrorCode::MathOverflow)?;
        }
        pool.total_burned = pool.total_burned.checked_add(amount).ok_or(ErrorCode::MathOverflow)?;
        pool.burn_count = pool.burn_count.checked_add(1).ok_or(ErrorCode::MathOverflow)?;
        pool.reward_available = pool
            .reward_available
            .checked_sub(reward)
            .ok_or(ErrorCode::MathOverflow)?;
        pool.pending_rewards = pool
            .pending_rewards
            .checked_add(reward)
            .ok_or(ErrorCode::MathOverflow)?;

        msg!("furno:burn:{}:{}", amount, reward);
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        let position = &ctx.accounts.position;
        let claimable = position
            .total_earned
            .checked_sub(position.total_claimed)
            .ok_or(ErrorCode::MathOverflow)?;
        require!(claimable > 0, ErrorCode::NothingToClaim);

        let pool_id = ctx.accounts.pool.pool_id;
        let pool_bump = ctx.accounts.pool.bump;
        transfer_from_vault(
            ctx.accounts.token_program.to_account_info(),
            ctx.accounts.vault.to_account_info(),
            ctx.accounts.mint.to_account_info(),
            ctx.accounts.user_token_account.to_account_info(),
            ctx.accounts.pool.to_account_info(),
            pool_id,
            pool_bump,
            claimable,
            ctx.accounts.mint.decimals,
        )?;

        let position = &mut ctx.accounts.position;
        position.total_claimed = position
            .total_claimed
            .checked_add(claimable)
            .ok_or(ErrorCode::MathOverflow)?;

        let pool = &mut ctx.accounts.pool;
        pool.pending_rewards = pool
            .pending_rewards
            .checked_sub(claimable)
            .ok_or(ErrorCode::MathOverflow)?;
        pool.total_claimed = pool
            .total_claimed
            .checked_add(claimable)
            .ok_or(ErrorCode::MathOverflow)?;

        msg!("furno:claim:{}", claimable);
        Ok(())
    }

    pub fn close_pool(ctx: Context<ClosePool>) -> Result<()> {
        require!(!ctx.accounts.pool.is_closed, ErrorCode::PoolClosed);
        let amount = ctx.accounts.pool.reward_available;
        let pool_id = ctx.accounts.pool.pool_id;
        let pool_bump = ctx.accounts.pool.bump;

        if amount > 0 {
            transfer_from_vault(
                ctx.accounts.token_program.to_account_info(),
                ctx.accounts.vault.to_account_info(),
                ctx.accounts.mint.to_account_info(),
                ctx.accounts.creator_token_account.to_account_info(),
                ctx.accounts.pool.to_account_info(),
                pool_id,
                pool_bump,
                amount,
                ctx.accounts.mint.decimals,
            )?;
        }

        let pool = &mut ctx.accounts.pool;
        pool.reward_available = 0;
        pool.is_closed = true;

        msg!("furno:close:{}", amount);
        Ok(())
    }
}

#[allow(clippy::too_many_arguments)]
fn transfer_from_vault<'info>(
    token_program: AccountInfo<'info>,
    vault: AccountInfo<'info>,
    mint: AccountInfo<'info>,
    to: AccountInfo<'info>,
    pool: AccountInfo<'info>,
    pool_id: u64,
    pool_bump: u8,
    amount: u64,
    decimals: u8,
) -> Result<()> {
    let id_bytes = pool_id.to_le_bytes();
    let bump_arr = [pool_bump];
    let seeds: &[&[u8]] = &[b"pool", id_bytes.as_ref(), &bump_arr];
    let signer_seeds: &[&[&[u8]]] = &[seeds];

    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            token_program,
            TransferChecked {
                from: vault,
                mint,
                to,
                authority: pool,
            },
            signer_seeds,
        ),
        amount,
        decimals,
    )
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        seeds = [b"config", authority.key().as_ref()],
        bump,
        payer = authority,
        space = 8 + Config::LEN
    )]
    pub config: Account<'info, Config>,

    #[account(
        init,
        seeds = [b"global"],
        bump,
        payer = authority,
        space = 8 + GlobalState::INIT_SPACE
    )]
    pub global: Account<'info, GlobalState>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        seeds = [b"global"],
        bump,
        payer = authority,
        space = 8 + GlobalState::INIT_SPACE
    )]
    pub global: Account<'info, GlobalState>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CreatePool<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(mut, seeds = [b"global"], bump = global.bump)]
    pub global: Box<Account<'info, GlobalState>>,

    #[account(
        init,
        payer = creator,
        space = 8 + Pool::INIT_SPACE,
        seeds = [b"pool", global.pool_count.to_le_bytes().as_ref()],
        bump
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(mint::token_program = token_program)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        init,
        payer = creator,
        seeds = [b"vault", pool.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = pool,
        token::token_program = token_program
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        token::mint = mint,
        token::authority = creator,
        token::token_program = token_program
    )]
    pub creator_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct TopUp<'info> {
    pub creator: Signer<'info>,

    #[account(
        mut,
        seeds = [b"pool", pool.pool_id.to_le_bytes().as_ref()],
        bump = pool.bump,
        has_one = creator @ ErrorCode::Unauthorized,
        has_one = mint,
        has_one = vault,
        has_one = token_program
    )]
    pub pool: Box<Account<'info, Pool>>,

    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        token::mint = mint,
        token::authority = creator,
        token::token_program = token_program
    )]
    pub creator_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    pub token_program: Interface<'info, TokenInterface>,
}

#[derive(Accounts)]
pub struct Burn<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [b"pool", pool.pool_id.to_le_bytes().as_ref()],
        bump = pool.bump
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(mut, address = pool.mint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(
        mut,
        token::mint = mint,
        token::authority = user,
        token::token_program = token_program
    )]
    pub user_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        init_if_needed,
        payer = user,
        space = 8 + UserPosition::INIT_SPACE,
        seeds = [b"position", pool.key().as_ref(), user.key().as_ref()],
        bump
    )]
    pub position: Box<Account<'info, UserPosition>>,

    #[account(address = pool.token_program)]
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    #[account(
        mut,
        seeds = [b"pool", pool.pool_id.to_le_bytes().as_ref()],
        bump = pool.bump
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(address = pool.mint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut, address = pool.vault)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        mut,
        seeds = [b"position", pool.key().as_ref(), user.key().as_ref()],
        bump = position.bump,
        has_one = user @ ErrorCode::Unauthorized
    )]
    pub position: Box<Account<'info, UserPosition>>,

    #[account(
        init_if_needed,
        payer = user,
        associated_token::mint = mint,
        associated_token::authority = user,
        associated_token::token_program = token_program
    )]
    pub user_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(address = pool.token_program)]
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClosePool<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        seeds = [b"pool", pool.pool_id.to_le_bytes().as_ref()],
        bump = pool.bump,
        has_one = creator @ ErrorCode::Unauthorized,
        has_one = mint,
        has_one = vault,
        has_one = token_program
    )]
    pub pool: Box<Account<'info, Pool>>,

    pub mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
        init_if_needed,
        payer = creator,
        associated_token::mint = mint,
        associated_token::authority = creator,
        associated_token::token_program = token_program
    )]
    pub creator_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[account]
pub struct Config {
    pub bump: u8,
    pub authority: Pubkey,
    pub is_active: bool,
    pub is_paused: bool,
    pub version: u8,
}

impl Config {
    pub const LEN: usize = 1 + 32 + 1 + 1 + 1;
}

#[account]
#[derive(InitSpace)]
pub struct GlobalState {
    pub authority: Pubkey,
    pub pool_count: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Pool {
    pub pool_id: u64,
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub token_program: Pubkey,
    pub decimals: u8,
    #[max_len(32)]
    pub name: String,
    #[max_len(10)]
    pub symbol: String,
    #[max_len(200)]
    pub description: String,
    #[max_len(200)]
    pub image_uri: String,
    pub reward_bps: u32,
    pub total_deposited: u64,
    pub reward_available: u64,
    pub pending_rewards: u64,
    pub total_burned: u64,
    pub total_claimed: u64,
    pub min_burn: u64,
    pub max_burn_per_wallet: u64,
    pub start_time: i64,
    pub end_time: i64,
    pub participants: u32,
    pub burn_count: u64,
    pub is_closed: bool,
    pub created_at: i64,
    pub bump: u8,
    pub vault_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct UserPosition {
    pub pool: Pubkey,
    pub user: Pubkey,
    pub total_burned: u64,
    pub total_earned: u64,
    pub total_claimed: u64,
    pub burn_count: u64,
    pub last_burn_at: i64,
    pub bump: u8,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Pool name exceeds 32 bytes")]
    NameTooLong,
    #[msg("Pool symbol exceeds 10 bytes")]
    SymbolTooLong,
    #[msg("Pool description exceeds 200 bytes")]
    DescriptionTooLong,
    #[msg("Image URI exceeds 200 bytes")]
    ImageUriTooLong,
    #[msg("Reward bps must be between 0 and 100000")]
    InvalidRewardBps,
    #[msg("A reward deposit is required when reward bps is non-zero")]
    DepositRequired,
    #[msg("End time must be after the start time and the current time")]
    InvalidTimeWindow,
    #[msg("Min burn cannot exceed max burn per wallet")]
    InvalidLimits,
    #[msg("Pool is closed")]
    PoolClosed,
    #[msg("Pool has not started yet")]
    PoolNotStarted,
    #[msg("Pool has ended")]
    PoolEnded,
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    #[msg("Amount is below the pool minimum burn")]
    BelowMinBurn,
    #[msg("Burn would exceed the per-wallet limit")]
    WalletLimitExceeded,
    #[msg("Pool does not have enough rewards available")]
    InsufficientRewards,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("Unauthorized")]
    Unauthorized,
    #[msg("Math overflow")]
    MathOverflow,
}
