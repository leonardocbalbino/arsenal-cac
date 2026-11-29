import Svg, { Circle, Path } from 'react-native-svg';

export type IconName = 'inicio' | 'habitualidade' | 'arsenal' | 'municao' | 'documentos' | 'clube';

/** Ícones de traço (24×24, stroke) usados na tab bar e nos atalhos. */
export function Icon({ name, size = 22, color, strokeWidth = 1.7 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'inicio' && <Path {...p} d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.8H9.2v5.8H5A1.5 1.5 0 0 1 3.5 19z" />}
      {name === 'habitualidade' && (
        <>
          <Circle {...p} cx={12} cy={12} r={8.5} />
          <Circle {...p} cx={12} cy={12} r={4.5} />
          <Circle cx={12} cy={12} r={1.4} fill={color} />
        </>
      )}
      {name === 'arsenal' && (
        <>
          <Path {...p} d="M2.5 7.5h18.5v3.8H10.6l-1.4 7.7H5l1.6-7.7H3.5a1 1 0 0 1-1-1z" />
          <Path {...p} d="M10.6 11.3v2.4a1.2 1.2 0 0 0 1.2 1.2h2a1.2 1.2 0 0 0 1.2-1.2v-2.4" />
          <Path {...p} d="M17.5 7.5V5.8" />
        </>
      )}
      {name === 'municao' && (
        <>
          <Path {...p} d="M8.5 3.5C6.9 5 6.1 7 6.1 9.2v11.3h4.8V9.2c0-2.2-.8-4.2-2.4-5.7z" />
          <Path {...p} d="M15.5 3.5c-1.6 1.5-2.4 3.5-2.4 5.7v11.3h4.8V9.2c0-2.2-.8-4.2-2.4-5.7z" />
          <Path {...p} d="M6.1 16.5h4.8M13.1 16.5h4.8" />
        </>
      )}
      {name === 'documentos' && (
        <>
          <Path {...p} d="M14 3.5H6.5A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5z" />
          <Path {...p} d="M14 3.5v5h5M8.5 13h7M8.5 16.5h5" />
        </>
      )}
      {name === 'clube' && (
        <>
          <Path {...p} d="M5 20.5V4" />
          <Path {...p} d="M5 4.5h12.5l-2.2 3.7 2.2 3.8H5" />
        </>
      )}
    </Svg>
  );
}
