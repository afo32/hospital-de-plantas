import { tr } from '@hdp/shared';
import { PlantFinder } from '@/components/PlantFinder';
import { Screen } from '@/components/Screen';

export default function SearchScreen() {
  return (
    <Screen title={tr('Buscar', 'Search')} subtitle={tr('Toda planta tiene su nombre', 'Every plant has its name')}>
      <PlantFinder />
    </Screen>
  );
}
