import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { importedEquipment } from './imported-exercise-catalog';
import { exerciseTerm } from './exercise-glossary';
import { numeric, uid, type TrainingRoom } from './model';
import { useFit } from './state';
import { Button, Card, Field, Txt, styles } from './ui';

const equipmentOptions = [...importedEquipment, 'adjustable_bench', 'rack'].sort();

export function TrainingRooms() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage?.startsWith('fr') ? 'fr' : i18n.resolvedLanguage?.startsWith('es') ? 'es' : 'en';
  const equipmentLabel = (id: string) => exerciseTerm(id, language) ?? id.replaceAll('_', ' ');
  const { journal, update } = useFit();
  const [draft, setDraft] = useState<TrainingRoom>();
  const [loads, setLoads] = useState('');
  const [query, setQuery] = useState('');
  const rooms = journal.trainingRooms ?? [];
  const selected = rooms.find(room => room.id === journal.activeTrainingRoomId);
  const numbers = loads.trim().split(/\s+/).filter(Boolean).map(numeric);
  const valid = draft?.name.trim() && numbers.every(load => load > 0 && load <= 400);

  function edit(room: TrainingRoom) {
    setDraft(room);
    setLoads(room.loadsKg.join(' '));
    setQuery('');
  }

  return <Card>
    <Txt variant="section">{t('trainingRooms')}</Txt>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {rooms.map(room => <Button key={room.id} label={room.name} tone={selected?.id === room.id ? 'primary' : 'secondary'} onPress={() =>
        update(previous => previous.activeWorkout ? previous : { ...previous, activeTrainingRoomId: room.id })} />)}
    </View>
    {selected && <Txt variant="small">{[...selected.equipment.map(equipmentLabel), selected.loadsKg.length ? `${selected.loadsKg.join(' · ')} kg` : ''].filter(Boolean).join(', ')}</Txt>}
    <View style={styles.row}>
      <Button label={t('newTrainingRoom')} tone="secondary" onPress={() => edit({ id: uid(), name: '', equipment: [], loadsKg: [] })} />
      {selected && <Button label={t('edit')} tone="secondary" onPress={() => edit(selected)} />}
    </View>
    {draft && <View style={styles.column}>
      <Field label={t('trainingRoomName')} value={draft.name} onChange={name => setDraft({ ...draft, name: name.slice(0, 40) })} />
      <Field label={t('trainingRoomWeightList')} value={loads} onChange={setLoads} />
      <Field label={t('equipment')} value={query} onChange={setQuery} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {equipmentOptions.filter(item => equipmentLabel(item).toLowerCase().includes(query.trim().toLowerCase())).map(item => <Button key={item}
          label={equipmentLabel(item)} tone={draft.equipment.includes(item) ? 'primary' : 'secondary'}
          onPress={() => setDraft({ ...draft, equipment: draft.equipment.includes(item) ? draft.equipment.filter(value => value !== item) : [...draft.equipment, item] })} />)}
      </View>
      <View style={styles.row}>
        <Button label={t('save')} disabled={!valid} onPress={() => {
          const room = { ...draft, name: draft.name.trim(), loadsKg: [...new Set(numbers)].sort((a, b) => a - b) };
          update(previous => {
            if (previous.activeWorkout) return previous;
            const other = (previous.trainingRooms ?? []).filter(item => item.id !== room.id);
            return { ...previous, trainingRooms: [...other, room], activeTrainingRoomId: room.id };
          });
          setDraft(undefined);
        }} />
        <Button label={t('cancel')} tone="secondary" onPress={() => setDraft(undefined)} />
      </View>
    </View>}
  </Card>;
}
