import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { furnoButton } from '../FurnoButton';
import { BurnCalculator } from './BurnCalculator';
import { usePools } from '@/hooks/useFurno';
import { poolStatus } from '@/lib/format';

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.08 * i, duration: 0.5, ease: [0.4, 0, 0.2, 1] } }),
};

export const Hero = () => {
  const { data: pools } = usePools();
  const live = pools?.filter((p) => poolStatus(p) === 'live').length;

  return (
    <section className="container grid items-center gap-14 pb-20 pt-14 lg:grid-cols-[1.15fr_1fr] lg:pt-24">
      <div className="flex flex-col gap-7">
        <motion.div variants={rise} initial="hidden" animate="show" custom={0}>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-card px-3 py-1 text-sm font-medium shadow-pop-sm">
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            {live !== undefined ? `${live} pool${live === 1 ? '' : 's'} burning right now` : 'Community burns on Solana'}
          </span>
        </motion.div>

        <motion.h1
          variants={rise}
          initial="hidden"
          animate="show"
          custom={1}
          className="text-[3.2rem] font-extrabold leading-[0.95] sm:text-7xl lg:text-[5.5rem]"
        >
          Don't trust
          <br />
          the dev's burn.
          <br />
          <span className="relative inline-block">
            <span className="fire-text">Be the burn.</span>
            <svg className="absolute -bottom-3 left-0 w-full" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden>
              <path d="M2 10 Q 75 2 150 8 T 298 6" fill="none" stroke="hsl(var(--ink))" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </span>
        </motion.h1>

        <motion.p variants={rise} initial="hidden" animate="show" custom={2} className="max-w-xl text-lg text-muted-foreground md:text-xl">
          Furno turns token burns into a community event. Devs fund a pool, you torch tokens from your own bag, and the
          pool pays you back — 50%, 100%, 200%, whatever the dev sets.
        </motion.p>

        <motion.div variants={rise} initial="hidden" animate="show" custom={3} className="flex flex-wrap gap-3">
          <Link to="/pools" className={furnoButton({ size: 'lg' })}>
            Find a pool <ArrowRight className="h-5 w-5" />
          </Link>
          <Link to="/create" className={furnoButton({ size: 'lg', variant: 'ghost' })}>
            I'm a dev
          </Link>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, rotate: 4, y: 30 }}
        animate={{ opacity: 1, rotate: 2, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
        className="flex justify-center lg:justify-end"
      >
        <BurnCalculator />
      </motion.div>
    </section>
  );
};
