import { tr } from '@hdp/shared';
import { MAX_NOTE_PHOTOS, type Note } from '@hdp/shared';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { dateTimeLabel } from '@/lib/dates';
import { createNote, deleteNote, getNotes, updateNote } from '@/lib/health';
import { pickPhotos, type PhotoSource } from '@/lib/media';
import { colors, space } from '@/theme/tokens';
import { AppText } from './AppText';
import { Banner } from './Banner';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { PhotoStrip } from './PhotoStrip';
import { PhotoViewer } from './PhotoViewer';
import { TextField } from './TextField';

/** Pestaña "Notas": diario de la planta con texto y fotos. */
export function NotesTab({ plantId }: { plantId: string }) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [viewer, setViewer] = useState<{ photos: string[]; index: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getNotes(plantId);
      setNotes(res.data);
      setOffline(res.offline);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudieron cargar las notas', 'Couldn\'t load the notes'));
    }
  }, [plantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addPhotos = async (source: PhotoSource) => {
    const uris = await pickPhotos(source, MAX_NOTE_PHOTOS - photos.length);
    if (uris.length) setPhotos((prev) => [...prev, ...uris].slice(0, MAX_NOTE_PHOTOS));
  };

  const save = async () => {
    if (!text.trim() && !photos.length) return;
    setSaving(true);
    try {
      const note = await createNote(plantId, text, photos);
      setNotes((prev) => [note, ...(prev ?? [])]);
      setText('');
      setPhotos([]);
    } catch (err) {
      Alert.alert(tr('No se pudo guardar la nota', 'Couldn\'t save the note'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      const note = await updateNote(editing.id, editing.text);
      setNotes((prev) => prev?.map((n) => (n.id === note.id ? note : n)) ?? null);
      setEditing(null);
    } catch (err) {
      Alert.alert(tr('No se pudo guardar', 'Couldn\'t save'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
    }
  };

  const remove = (note: Note) => {
    const go = async () => {
      try {
        await deleteNote(note.id);
        setNotes((prev) => prev?.filter((n) => n.id !== note.id) ?? null);
      } catch (err) {
        Alert.alert(tr('No se pudo borrar', 'Couldn\'t delete'), err instanceof Error ? err.message : tr('Inténtalo de nuevo.', 'Try again.'));
      }
    };
    if (Platform.OS === 'web') return void go();
    Alert.alert(tr('Borrar nota', 'Delete entry'), tr('¿Seguro? Se borrarán también sus fotos.', 'Are you sure? Its photos will be deleted too.'), [
      { text: tr('Cancelar', 'Cancel'), style: 'cancel' },
      { text: tr('Borrar', 'Delete'), style: 'destructive', onPress: () => void go() },
    ]);
  };

  return (
    <View style={styles.wrap}>
      {offline ? (
        <Banner tone="warning" title={tr('Sin conexión', 'Offline')}>
          <AppText variant="small" color={colors.berry}>
            {tr('Ves las notas guardadas. Para escribir una nueva necesitas conexión.', 'You\'re viewing saved notes. You need a connection to write a new one.')}</AppText>
        </Banner>
      ) : (
        <Card style={styles.composer}>
          <AppText variant="heading" color={colors.mossDeep}>
            {tr('Nueva nota', 'New note')}</AppText>
          <TextField
            label={tr('¿Qué has visto o hecho?', 'What have you seen or done?')}
            value={text}
            onChangeText={setText}
            placeholder={tr('Hoja nueva, la cambié de sitio, le salieron flores…', 'New leaf, moved it, it flowered…')}
            multiline
            maxLength={2000}
            style={styles.textarea}
          />
          {photos.length ? <PhotoStrip photos={photos} onRemove={(i) => setPhotos((p) => p.filter((_, j) => j !== i))} /> : null}
          {photos.length < MAX_NOTE_PHOTOS ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label={tr('📷 Cámara', '📷 Camera')} variant="outline" onPress={() => void addPhotos('camera')} />
              </View>
              <View style={styles.flex}>
                <Button label={tr('🖼 Galería', '🖼 Gallery')} variant="outline" onPress={() => void addPhotos('library')} />
              </View>
            </View>
          ) : null}
          <Button
            label={tr('Guardar nota', 'Save note')}
            onPress={save}
            loading={saving}
            disabled={!text.trim() && !photos.length}
          />
        </Card>
      )}

      {error ? (
        <View style={styles.center}>
          <AppText color={colors.berry} center>
            {error}
          </AppText>
          <Button label={tr('Reintentar', 'Retry')} variant="outline" onPress={load} />
        </View>
      ) : !notes ? (
        <ActivityIndicator color={colors.moss} />
      ) : notes.length === 0 ? (
        <EmptyState title={tr('Su diario está en blanco', 'Its diary is empty')} message={tr('Apunta cómo va: hojas nuevas, cambios de sitio, flores… y añade fotos para ver su evolución.', 'Note how it\'s doing: new leaves, moves, flowers… and add photos to see how it changes.')} />
      ) : (
        notes.map((n) => (
          <Card key={n.id} style={styles.note}>
            <AppText variant="label" color={colors.gold}>
              {dateTimeLabel(n.createdAt)}
              {!n.mine && n.authorName ? ` · ${n.authorName}` : ''}
            </AppText>
            {editing?.id === n.id ? (
              <>
                <TextField
                  label={tr('Texto', 'Text')}
                  value={editing.text}
                  onChangeText={(t) => setEditing({ id: n.id, text: t })}
                  multiline
                  maxLength={2000}
                  style={styles.textarea}
                />
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Button label={tr('Cancelar', 'Cancel')} variant="ghost" onPress={() => setEditing(null)} />
                  </View>
                  <View style={styles.flex}>
                    <Button label={tr('Guardar', 'Save')} onPress={saveEdit} />
                  </View>
                </View>
              </>
            ) : n.text ? (
              <AppText>{n.text}</AppText>
            ) : null}
            {n.photos.length ? (
              <PhotoStrip photos={n.photos} size={96} onPress={(i) => setViewer({ photos: n.photos, index: i })} />
            ) : null}
            {n.mine && !offline && editing?.id !== n.id ? (
              <View style={styles.actions}>
                <Pressable onPress={() => setEditing({ id: n.id, text: n.text ?? '' })} hitSlop={8} accessibilityRole="button">
                  <AppText variant="label" color={colors.moss}>
                    {tr('Editar', 'Edit')}</AppText>
                </Pressable>
                <Pressable onPress={() => remove(n)} hitSlop={8} accessibilityRole="button">
                  <AppText variant="label" color={colors.berry}>
                    {tr('Borrar', 'Delete')}</AppText>
                </Pressable>
              </View>
            ) : null}
          </Card>
        ))
      )}

      <PhotoViewer photos={viewer?.photos ?? []} index={viewer?.index ?? null} onClose={() => setViewer(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  composer: { gap: space.md },
  textarea: { minHeight: 90, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: space.md },
  note: { gap: space.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.lg },
});
