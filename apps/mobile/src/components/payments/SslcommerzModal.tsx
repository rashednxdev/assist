import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { PAYMENT_RETURN_PARAMS, type PaymentReturnStatus } from '@ibas/shared-types';
import { colors, spacing } from '@/theme';

export interface SslcommerzResult {
  status: PaymentReturnStatus;
  tranId: string | null;
}

/** The API sends mobile payers back to `ibaslearn://payment-result?payment=…&tran_id=…`. */
function parseReturn(url: string): SslcommerzResult | null {
  const isAppReturn = url.startsWith('ibaslearn://');
  const queryStart = url.indexOf('?');
  if (queryStart < 0) return null;
  const params = new URLSearchParams(url.slice(queryStart + 1).split('#')[0]);
  const status = params.get(PAYMENT_RETURN_PARAMS.status);
  if (!status || (!isAppReturn && !params.get(PAYMENT_RETURN_PARAMS.tranId))) return null;
  if (!isAppReturn && /sslcommerz\.com/i.test(url)) return null;
  return {
    status: status === 'success' || status === 'cancelled' ? status : 'failed',
    tranId: params.get(PAYMENT_RETURN_PARAMS.tranId),
  };
}

/** Full-screen SSLCommerz checkout; reports the outcome once the gateway sends the payer back. */
export function SslcommerzModal({
  url,
  sandbox,
  onResult,
}: {
  /** Gateway page from `/payments/sslcommerz/init`; null hides the modal. */
  url: string | null;
  sandbox: boolean;
  onResult: (result: SslcommerzResult) => void;
}) {
  const [loading, setLoading] = useState(true);

  function intercept(target: string): boolean {
    const result = parseReturn(target);
    if (!result) return true;
    onResult(result);
    return false;
  }

  return (
    <Modal
      visible={url != null}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => onResult({ status: 'cancelled', tranId: null })}
    >
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <View style={styles.titleWrap}>
            <Text style={styles.title}>Secure payment · SSLCommerz</Text>
            {sandbox ? <Text style={styles.sandbox}>Test mode: no real money is charged</Text> : null}
          </View>
          <Pressable
            style={styles.closeBtn}
            onPress={() => onResult({ status: 'cancelled', tranId: null })}
            hitSlop={8}
            accessibilityLabel="Close payment"
          >
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.webWrap}>
          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Opening secure payment…</Text>
            </View>
          ) : null}
          {url ? (
            <WebView
              source={{ uri: url }}
              style={styles.webview}
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onShouldStartLoadWithRequest={(req) => intercept(req.url)}
              onNavigationStateChange={(nav) => {
                intercept(nav.url);
              }}
              originWhitelist={['https://*', 'http://*', 'ibaslearn://*']}
              setSupportMultipleWindows={false}
              javaScriptEnabled
              domStorageEnabled
              thirdPartyCookiesEnabled
              sharedCookiesEnabled
            />
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  titleWrap: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sandbox: { fontSize: 11, fontWeight: '700', color: '#b45309' },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  webWrap: { flex: 1, backgroundColor: colors.white },
  webview: { flex: 1 },
  loading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.85)',
    zIndex: 2,
  },
  loadingText: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
});
