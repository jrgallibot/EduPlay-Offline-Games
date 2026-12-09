import React from 'react';
import { LinkingOptions } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import HomeScreen from '../screens/HomeScreen';
import GameSelectScreen from '../screens/GameSelectScreen';
import ParentDashboard from '../screens/ParentDashboard';
import VideoStudioScreen from '../screens/VideoStudioScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import TermsScreen from '../screens/TermsScreen';
import NotFoundScreen from '../screens/NotFoundScreen';
import MathMonstersGame from '../games/mathMonsters';
import StoryBuilderGame from '../games/storyBuilder';
import WorldExplorerGame from '../games/worldExplorer';
import ArtDetectiveGame from '../games/artDetective';
import ScienceLabGame from '../games/scienceLab';
import ChefFractionsGame from '../games/chefFractions';
import CodeBlocksGame from '../games/codeBlocks';
import EcoGuardiansGame from '../games/ecoGuardians';
import MusicRhythmGame from '../games/musicRhythm';
import LogicTownGame from '../games/logicTown';
import FruitFinderGame from '../games/fruitFinder';
import ColorMatchParadeGame from '../games/colorMatchParade';
import LetterPopBalloonsGame from '../games/letterPopBalloons';
import NumberHopGame from '../games/numberHop';
import AnimalSoundMatchGame from '../games/animalSoundMatch';
import MemoryMatchGame from '../games/memoryMatch';
import SpellingBeeGame from '../games/spellingBee';
import ClockTimeGame from '../games/clockTime';
import { COLORS } from '../theme/colors';

export type RootStackParamList = {
  Home: undefined;
  GameSelect: undefined;
  ParentDashboard: undefined;
  VideoStudio: { verified?: boolean } | undefined;
  PrivacyPolicy: undefined;
  Terms: undefined;
  NotFound: undefined;
  MathMonsters: undefined;
  StoryBuilder: undefined;
  WorldExplorer: undefined;
  ArtDetective: undefined;
  ScienceLab: undefined;
  ChefFractions: undefined;
  CodeBlocks: undefined;
  EcoGuardians: undefined;
  MusicRhythm: undefined;
  LogicTown: undefined;
  FruitFinder: undefined;
  ColorMatchParade: undefined;
  LetterPopBalloons: undefined;
  NumberHop: undefined;
  AnimalSoundMatch: undefined;
  MemoryMatch: undefined;
  SpellingBee: undefined;
  ClockTime: undefined;
};

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['eduplay-offline://', 'https://eduplay-offline.app'],
  config: {
    screens: {
      Home: '',
      GameSelect: 'games',
      ParentDashboard: 'parent-dashboard',
      VideoStudio: 'video-studio',
      PrivacyPolicy: 'privacy',
      Terms: 'terms',
      MathMonsters: 'games/math-monsters',
      StoryBuilder: 'games/story-builder',
      WorldExplorer: 'games/world-explorer',
      ArtDetective: 'games/art-detective',
      ScienceLab: 'games/science-lab',
      ChefFractions: 'games/chef-fractions',
      CodeBlocks: 'games/code-blocks',
      EcoGuardians: 'games/eco-guardians',
      MusicRhythm: 'games/music-rhythm',
      LogicTown: 'games/logic-town',
      FruitFinder: 'games/fruit-finder',
      ColorMatchParade: 'games/color-match-parade',
      LetterPopBalloons: 'games/letter-pop-balloons',
      NumberHop: 'games/number-hop',
      AnimalSoundMatch: 'games/animal-sound-match',
      MemoryMatch: 'games/memory-match',
      SpellingBee: 'games/spelling-bee',
      ClockTime: 'games/clock-time',
      NotFound: '*',
    },
  },
};

const Stack = createStackNavigator<RootStackParamList>();

const RootNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.primaryDark,
        },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        cardStyle: { flex: 1 },
      }}
    >
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="GameSelect"
        component={GameSelectScreen}
        options={{ title: 'Choose Your Game' }}
      />
      <Stack.Screen
        name="ParentDashboard"
        component={ParentDashboard}
        options={{ title: 'Control Settings' }}
      />
      <Stack.Screen
        name="VideoStudio"
        component={VideoStudioScreen}
        options={{ title: 'AI Video Studio' }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{ title: 'Privacy Policy' }}
      />
      <Stack.Screen
        name="Terms"
        component={TermsScreen}
        options={{ title: 'Terms of Service' }}
      />
      <Stack.Screen
        name="NotFound"
        component={NotFoundScreen}
        options={{ title: 'Page Not Found' }}
      />
      <Stack.Screen
        name="MathMonsters"
        component={MathMonstersGame}
        options={{ title: 'Math Monsters Arena' }}
      />
      <Stack.Screen
        name="StoryBuilder"
        component={StoryBuilderGame}
        options={{ title: 'Story Builder Kids' }}
      />
      <Stack.Screen
        name="WorldExplorer"
        component={WorldExplorerGame}
        options={{ title: 'World Explorer' }}
      />
      <Stack.Screen
        name="ArtDetective"
        component={ArtDetectiveGame}
        options={{ title: 'Art Detective' }}
      />
      <Stack.Screen
        name="ScienceLab"
        component={ScienceLabGame}
        options={{ title: 'Science Tap Lab' }}
      />
      <Stack.Screen
        name="ChefFractions"
        component={ChefFractionsGame}
        options={{ title: 'Chef Fractions' }}
      />
      <Stack.Screen
        name="CodeBlocks"
        component={CodeBlocksGame}
        options={{ title: 'Code Blocks' }}
      />
      <Stack.Screen
        name="EcoGuardians"
        component={EcoGuardiansGame}
        options={{ title: 'Eco Guardians' }}
      />
      <Stack.Screen
        name="MusicRhythm"
        component={MusicRhythmGame}
        options={{ title: 'Music Rhythm Tiles' }}
      />
      <Stack.Screen
        name="LogicTown"
        component={LogicTownGame}
        options={{ title: 'Logic Town Builder' }}
      />
      <Stack.Screen
        name="FruitFinder"
        component={FruitFinderGame}
        options={{ title: 'Fruit Finder' }}
      />
      <Stack.Screen
        name="ColorMatchParade"
        component={ColorMatchParadeGame}
        options={{ title: 'Color Match Parade' }}
      />
      <Stack.Screen
        name="LetterPopBalloons"
        component={LetterPopBalloonsGame}
        options={{ title: 'Letter Pop Balloons' }}
      />
      <Stack.Screen
        name="NumberHop"
        component={NumberHopGame}
        options={{ title: 'Number Hop' }}
      />
      <Stack.Screen
        name="AnimalSoundMatch"
        component={AnimalSoundMatchGame}
        options={{ title: 'Animal Sound Match' }}
      />
      <Stack.Screen
        name="MemoryMatch"
        component={MemoryMatchGame}
        options={{ title: 'Memory Match' }}
      />
      <Stack.Screen
        name="SpellingBee"
        component={SpellingBeeGame}
        options={{ title: 'Spelling Bee' }}
      />
      <Stack.Screen
        name="ClockTime"
        component={ClockTimeGame}
        options={{ title: 'Clock Time Master' }}
      />
    </Stack.Navigator>
  );
};

export default RootNavigator;
