import { Icon, type IconNode, type LucideProps } from 'lucide-react';
import { strokeFor } from './registry';

/**
 * Social profile glyphs in the lucide outline style (lucide dropped brand icons).
 * Object icons: they never mirror in RTL.
 */
const facebook: IconNode = [
  ['path', { d: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z', key: 'fb' }],
];

const instagram: IconNode = [
  ['rect', { width: '20', height: '20', x: '2', y: '2', rx: '5', ry: '5', key: 'frame' }],
  ['path', { d: 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z', key: 'lens' }],
  ['line', { x1: '17.5', x2: '17.51', y1: '6.5', y2: '6.5', key: 'dot' }],
];

type SocialIconProps = Omit<LucideProps, 'ref'> & { size?: number };

export function FacebookIcon({ size = 20, strokeWidth, ...props }: SocialIconProps) {
  return <Icon iconNode={facebook} size={size} strokeWidth={strokeWidth ?? strokeFor(size)} aria-hidden="true" {...props} />;
}

export function InstagramIcon({ size = 20, strokeWidth, ...props }: SocialIconProps) {
  return <Icon iconNode={instagram} size={size} strokeWidth={strokeWidth ?? strokeFor(size)} aria-hidden="true" {...props} />;
}
