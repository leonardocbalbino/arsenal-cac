// Completa o app.json: o App ID do AdMob (com "~") é gravado no binário, então vem
// das variáveis de ambiente do EAS (ADMOB_IOS_APP_ID / ADMOB_ANDROID_APP_ID).
// Sem elas, ficam os App IDs de teste do Google. Os IDs de bloco vêm do painel admin.
module.exports = ({ config }) => ({
  ...config,
  plugins: config.plugins.map((p) =>
    Array.isArray(p) && p[0] === 'react-native-google-mobile-ads'
      ? [
          p[0],
          {
            ...p[1],
            iosAppId: process.env.ADMOB_IOS_APP_ID || p[1].iosAppId,
            androidAppId: process.env.ADMOB_ANDROID_APP_ID || p[1].androidAppId,
          },
        ]
      : p,
  ),
});
