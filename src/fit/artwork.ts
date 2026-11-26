import type { ImageSourcePropType } from 'react-native';

export const artwork: Record<'fitness' | 'food' | 'training' | 'chickpeas', ImageSourcePropType> = {
  fitness: require('../../assets/images/fitvision-fitness.jpg'),
  food: require('../../assets/images/fitvision-food.jpg'),
  training: require('../../assets/images/fitvision-training.jpg'),
  chickpeas: require('../../assets/images/fitvision-chickpeas.jpg'),
};
