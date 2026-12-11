// Level rewards: frames that get cooler as you level up, plus a few real perks. Kept free of other imports
// so the streak code can read the freeze bonus without a circular dependency.

export const MAX_LEVEL = 40;
export type FrameId = 'plain' | 'bronze' | 'silver' | 'gold' | 'steel' | 'titanium' | 'ember' | 'foil';
export const FRAMES: { from: number; id: FrameId; name: string }[] = [
  { from: 1, id: 'plain', name: 'Basic frame' },
  { from: 5, id: 'bronze', name: 'Bronze frame' },
  { from: 10, id: 'silver', name: 'Silver frame' },
  { from: 15, id: 'gold', name: 'Gold frame' },
  { from: 20, id: 'steel', name: 'Steel frame' },
  { from: 25, id: 'titanium', name: 'Titanium frame' },
  { from: 30, id: 'ember', name: 'Ember frame' },
  { from: 40, id: 'foil', name: 'Legend foil frame' },
];
export const frameFor = (level: number): FrameId => [...FRAMES].reverse().find((f) => level >= f.from)?.id ?? 'plain';

export type Reward = { level: number; kind: 'frame' | 'freeze' | 'theme' | 'ai' | 'card'; name: string; desc: string; later?: boolean; amount?: number };
export const REWARDS: Reward[] = [
  { level: 5, kind: 'frame', name: 'Bronze frame', desc: 'A bronze ring around your profile picture' },
  { level: 10, kind: 'frame', name: 'Silver frame', desc: 'A silver ring around your profile picture' },
  { level: 10, kind: 'freeze', name: '+1 streak freeze', desc: 'One more missed day a month without losing your streak', amount: 1 },
  { level: 15, kind: 'frame', name: 'Gold frame', desc: 'A glowing gold ring' },
  { level: 15, kind: 'theme', name: 'Gold theme', desc: 'Turn the whole app gold in Settings' },
  { level: 20, kind: 'frame', name: 'Steel frame', desc: 'A steel ring with a moving shine' },
  { level: 20, kind: 'ai', name: '+5 AI coach questions a month', desc: 'Extra questions for the AI coach', amount: 5, later: true },
  { level: 25, kind: 'frame', name: 'Titanium frame', desc: 'A titanium ring with a cool glow' },
  { level: 25, kind: 'freeze', name: '+1 streak freeze', desc: 'One more missed day a month without losing your streak', amount: 1 },
  { level: 30, kind: 'frame', name: 'Ember frame', desc: 'An animated ember ring' },
  { level: 30, kind: 'ai', name: '+5 more AI coach questions a month', desc: 'Extra questions for the AI coach', amount: 5, later: true },
  { level: 35, kind: 'freeze', name: '+1 streak freeze', desc: 'One more missed day a month without losing your streak', amount: 1 },
  { level: 40, kind: 'frame', name: 'Legend foil frame', desc: 'A holographic foil ring, the rarest in Voimo' },
  { level: 40, kind: 'card', name: 'Foil level card', desc: 'Your level card shimmers like a foil trading card' },
  { level: 40, kind: 'ai', name: '+10 more AI coach questions a month', desc: 'Extra questions for the AI coach', amount: 10, later: true },
];
export const rewardsAt = (level: number) => REWARDS.filter((r) => r.level === level);
/** Extra streak freezes per month unlocked by the highest level reached. */
export const bonusFreezes = (level = 1) => REWARDS.filter((r) => r.kind === 'freeze' && level >= r.level).reduce((a, r) => a + (r.amount ?? 0), 0);
/** Bonus AI questions a month (applied by the server once the AI coach launches, after it checks the level). */
export const bonusAi = (level = 1) => REWARDS.filter((r) => r.kind === 'ai' && level >= r.level).reduce((a, r) => a + (r.amount ?? 0), 0);
export const GOLD_THEME_LEVEL = 15;
