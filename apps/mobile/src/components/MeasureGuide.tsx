import { tr } from '@hdp/shared';
import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { colors, fonts, radius, space } from '@/theme/tokens';
import { AppText } from './AppText';

type Props = { kind: 'pot' | 'plant'; shape?: 'round' | 'rectangular' };

const INK = colors.berry;

/**
 * Línea con punta de flecha en los dos extremos.
 * Las puntas se dibujan a mano: los Marker de react-native-svg en Android
 * no aceptan orient="auto-start-reverse" y cierran la app.
 */
function Arrow({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (x: number, y: number, a: number) => {
    const len = 8;
    const spread = Math.PI / 7;
    const p1 = `${x - len * Math.cos(a - spread)},${y - len * Math.sin(a - spread)}`;
    const p2 = `${x - len * Math.cos(a + spread)},${y - len * Math.sin(a + spread)}`;
    return <Polygon points={`${x},${y} ${p1} ${p2}`} fill={INK} />;
  };
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth="2" />
      {head(x2, y2, angle)}
      {head(x1, y1, angle + Math.PI)}
    </G>
  );
}

function Label({ x, y, text, anchor = 'middle' }: { x: number; y: number; text: string; anchor?: 'middle' | 'start' | 'end' }) {
  return (
    <SvgText x={x} y={y} fill={INK} fontSize="13" fontFamily={fonts.bodyBold} textAnchor={anchor}>
      {text}
    </SvgText>
  );
}

function PotDrawing({ rect }: { rect: boolean }) {
  return (
    <Svg width="100%" height={156} viewBox="0 0 300 156">
      {/* maceta de lado */}
      <Path d="M60 40 H180 L168 135 H72 Z" fill={colors.ember} opacity={0.85} />
      <Rect x="54" y="32" width="132" height="14" rx="3" fill="#B5652A" />
      {/* tierra */}
      <Path d="M64 46 H176 L175 54 H65 Z" fill="#6B4A2E" />
      {/* A: boca por dentro */}
      <Arrow x1={64} y1={22} x2={176} y2={22} />
      <Label x={120} y={16} text={rect ? tr('A · Ancho', 'A · Width') : tr('A · Diámetro', 'A · Diameter')} />
      {/* B: alto */}
      <Arrow x1={200} y1={32} x2={200} y2={135} />
      {rect ? <Label x={200} y={150} text={tr('B · Alto', 'B · Height')} /> : <Label x={208} y={88} text={tr('B · Alto', 'B · Height')} anchor="start" />}
      {rect ? (
        <G>
          {/* vista desde arriba */}
          <Rect x="238" y="44" width="56" height="30" fill="none" stroke={colors.bark} strokeWidth="2" />
          <Arrow x1={238} y1={86} x2={294} y2={86} />
          <Label x={266} y={104} text={tr('C · Largo', 'C · Length')} />
          <SvgText x={266} y={36} fill={colors.barkSoft} fontSize="10" textAnchor="middle" fontFamily={fonts.body}>
            {tr('desde arriba', 'from above')}</SvgText>
        </G>
      ) : null}
    </Svg>
  );
}

function PlantDrawing() {
  return (
    <Svg width="100%" height={170} viewBox="0 0 300 170">
      {/* maceta */}
      <Path d="M115 112 H185 L178 160 H122 Z" fill={colors.ember} opacity={0.85} />
      <Rect x="110" y="106" width="80" height="10" rx="3" fill="#B5652A" />
      {/* follaje */}
      <Path d="M150 108 C150 80 150 60 150 30" stroke={colors.moss} strokeWidth="5" fill="none" />
      <Ellipse cx="112" cy="70" rx="40" ry="14" fill={colors.fern} transform="rotate(-18 112 70)" />
      <Ellipse cx="186" cy="62" rx="38" ry="14" fill={colors.moss} transform="rotate(15 186 62)" />
      <Ellipse cx="150" cy="30" rx="14" ry="22" fill="#A9C084" />
      <Ellipse cx="128" cy="96" rx="26" ry="9" fill={colors.moss} transform="rotate(-10 128 96)" />
      {/* A: alto desde la tierra hasta la hoja más alta */}
      <Arrow x1={240} y1={10} x2={240} y2={108} />
      <Line x1="150" y1="8" x2="246" y2="8" stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
      <Line x1="185" y1="108" x2="246" y2="108" stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
      <Label x={246} y={62} text={tr('A · Alto', 'A · Height')} anchor="start" />
      {/* B: ancho de punta a punta */}
      <Arrow x1={74} y1={138} x2={224} y2={138} />
      <Line x1="74" y1="80" x2="74" y2="142" stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
      <Line x1="224" y1="72" x2="224" y2="142" stroke={INK} strokeWidth="1" strokeDasharray="4 3" />
      <Label x={60} y={160} text={tr('B · Ancho', 'B · Width')} anchor="start" />
    </Svg>
  );
}

/** Dibujo que explica qué medir exactamente (maceta o planta). */
export function MeasureGuide({ kind, shape = 'round' }: Props) {
  const rect = shape === 'rectangular';
  return (
    <View style={styles.wrap}>
      {kind === 'pot' ? <PotDrawing rect={rect} /> : <PlantDrawing />}
      {kind === 'pot' ? (
        <View style={styles.legend}>
          <AppText variant="small">
            <AppText variant="small" color={INK} style={styles.bold}>
              {tr('A · ', 'A · ')}{rect ? tr('Ancho', 'Width') : tr('Diámetro', 'Diameter')}:{' '}
            </AppText>
            {rect
              ? tr('el lado corto de la boca, por dentro, de pared a pared.', 'the short side of the opening, inside, wall to wall.')
              : tr('la boca de la maceta (la parte de arriba), por dentro, de pared a pared pasando por el centro.', 'the opening of the pot (the top), inside, wall to wall through the middle.')}
          </AppText>
          <AppText variant="small">
            <AppText variant="small" color={INK} style={styles.bold}>
              {tr('B · Alto:', 'B · Height:')}{' '}
            </AppText>
            {tr('desde la base hasta el borde de arriba, sin contar el plato.', 'from the base to the top rim, not counting the saucer.')}</AppText>
          {rect ? (
            <AppText variant="small">
              <AppText variant="small" color={INK} style={styles.bold}>
                {tr('C · Largo:', 'C · Length:')}{' '}
              </AppText>
              {tr('el lado largo de la boca, por dentro.', 'the long side of the opening, inside.')}</AppText>
          ) : null}
          <AppText variant="small" color={colors.barkSoft}>
            {tr('Sin metro: un palmo abierto son unos 20 cm; un folio A4 mide 21 × 30 cm.', 'No tape measure? An open hand span is about 20 cm; an A4 sheet is 21 × 30 cm.')}</AppText>
        </View>
      ) : (
        <View style={styles.legend}>
          <AppText variant="small">
            <AppText variant="small" color={INK} style={styles.bold}>
              {tr('A · Alto:', 'A · Height:')}{' '}
            </AppText>
            {tr('desde la superficie de la tierra hasta la punta de la hoja (o tallo) más alta. No cuentes la maceta.', 'from the soil surface to the tip of the highest leaf (or stem). Don\'t count the pot.')}</AppText>
          <AppText variant="small">
            <AppText variant="small" color={INK} style={styles.bold}>
              {tr('B · Ancho:', 'B · Width:')}{' '}
            </AppText>
            {tr('la planta entera, no una hoja ni el tallo: de la punta de la hoja más separada de un lado a la del otro, por la parte más ancha.', 'the whole plant, not one leaf or the stem: from the tip of the furthest leaf on one side to the furthest on the other, at the widest point.')}</AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.vellum,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.sm,
    gap: space.xs,
  },
  legend: { gap: 4, paddingHorizontal: space.xs },
  bold: { fontFamily: fonts.bodyBold },
});
