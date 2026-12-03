import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '@/components/icons';
import { colors, fonts } from '@/constants/theme';
import { ALTURA_BANNER, BannerAnuncio, useMostraBanner, usePrepararIntersticial } from '@/components/Anuncios';

function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  return <Icon name={name} size={23} color={focused ? colors.accentText : colors.tabInactive} strokeWidth={focused ? 1.9 : 1.6} />;
}

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.label, { color: focused ? colors.text : colors.tabInactive }]}>{label}</Text>;
}

export default function AppTabsLayout() {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 10);
  const mostraBanner = useMostraBanner();
  usePrepararIntersticial();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        // Plano grátis: reserva a faixa do banner acima da tab bar.
        sceneStyle: mostraBanner ? { paddingBottom: ALTURA_BANNER, backgroundColor: colors.bg } : undefined,
        tabBarStyle: [styles.tabBar, { height: 62 + bottom, paddingBottom: bottom }],
        tabBarItemStyle: { paddingTop: 0 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ focused }) => <TabIcon name="inicio" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label="Início" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="habitualidade/index"
        options={{
          title: 'Habitualidade',
          tabBarIcon: ({ focused }) => <TabIcon name="habitualidade" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label="Habitualidade" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="arsenal/index"
        options={{
          title: 'Arsenal',
          tabBarIcon: ({ focused }) => <TabIcon name="arsenal" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label="Arsenal" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="municao/index"
        options={{
          title: 'Munição',
          tabBarIcon: ({ focused }) => <TabIcon name="municao" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label="Munição" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="documentos/index"
        options={{
          title: 'Docs',
          tabBarIcon: ({ focused }) => <TabIcon name="documentos" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label="Docs" focused={focused} />,
        }}
      />

      {/* Vencimentos entra por push a partir do Início, mas mantém a tab bar (spec). */}
      <Tabs.Screen name="vencimentos/index" options={{ href: null }} />
    </Tabs>
    <BannerAnuncio bottom={62 + bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: 'rgba(13,15,14,0.94)',
    borderTopColor: colors.borderSoft,
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  label: { fontFamily: fonts.sansMedium, fontSize: 10.5, marginTop: 3 },
});
