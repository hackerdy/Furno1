import { motion } from 'framer-motion';

const STEPS = [
  {
    n: '01',
    title: 'Dev funds a pool',
    body: 'Instead of burning 20% of supply behind closed doors, the dev locks a reward stash in a Furno pool and sets the claim-back rate.',
    tone: 'bg-card',
  },
  {
    n: '02',
    title: 'You torch your tokens',
    body: 'Connect, pick the pool, burn from your own wallet. The tokens are destroyed on-chain — the supply actually shrinks.',
    tone: 'bg-secondary',
  },
  {
    n: '03',
    title: 'Claim back your cut',
    body: 'Your reward is reserved the instant you burn. Claim whenever you like — even after the pool ends.',
    tone: 'bg-primary text-primary-foreground',
  },
];

export const HowItWorks = () => (
  <section className="container py-24">
    <div className="mb-12 flex flex-col gap-3">
      <span className="text-sm font-bold uppercase tracking-widest text-primary">How it works</span>
      <h2 className="max-w-2xl text-4xl font-extrabold leading-[1.05] md:text-5xl">
        Three steps from "trust me bro" to proof on-chain.
      </h2>
    </div>
    <div className="grid gap-6 md:grid-cols-3">
      {STEPS.map((s, i) => (
        <motion.div
          key={s.n}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ delay: i * 0.1, duration: 0.5 }}
          className={`pop-card flex flex-col gap-4 p-7 ${s.tone} ${i === 1 ? 'md:translate-y-8' : ''}`}
        >
          <span className="num text-5xl font-bold opacity-90">{s.n}</span>
          <h3 className="text-2xl font-extrabold">{s.title}</h3>
          <p className="leading-relaxed opacity-85">{s.body}</p>
        </motion.div>
      ))}
    </div>
  </section>
);
