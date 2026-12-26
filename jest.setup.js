import {Dimensions} from 'react-native';

// React Native's own test screen is big enough to be a tablet. Tests are about
// a phone unless they say otherwise.
const phone = {width: 390, height: 844, scale: 3, fontScale: 1};
Dimensions.set({window: phone, screen: phone});
