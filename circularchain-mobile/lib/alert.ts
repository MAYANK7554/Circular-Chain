import { Alert, AlertButton, Platform } from 'react-native';

/**
 * Alert.alert on iOS/Android. React Native Web's Alert.alert does nothing, so on
 * web the same alert uses the browser's dialogs: one button -> alert(); several
 * -> confirm(), where OK runs the main button and Cancel runs the "cancel" one.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  if (!buttons || buttons.length <= 1) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }
  const cancel = buttons.find((b) => b.style === 'cancel');
  const main = buttons.find((b) => b !== cancel) ?? buttons[0];
  if (window.confirm(text)) main.onPress?.();
  else cancel?.onPress?.();
}
