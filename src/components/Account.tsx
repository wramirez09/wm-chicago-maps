import React, {useState} from 'react';
import {ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View} from 'react-native';

import {canSignIn, signIn, type SignInProvider, signOut, useSignedIn} from '../api/auth';
import {HIGHLIGHT, inked, ON_HIGHLIGHT, ROUNDED, type Theme, useTheme, useThemedStyles} from '../config/theme';
import {InkButton} from './InkButton';
import {Page} from './Page';
import {Dialog} from './tablet/Dialog';

/** Opens the account, or sign-in. Left out of released builds that have nowhere to sign in. */
export function AccountButton({onPress}: {onPress: () => void}) {
  const styles = useThemedStyles(createStyles);
  const signedIn = useSignedIn();
  const {link} = useTheme();
  const color = {borderColor: signedIn ? ON_HIGHLIGHT : link};
  if (!canSignIn && !__DEV__) {
    return null;
  }
  return (
    <Pressable
      onPress={onPress}
      style={[styles.round, signedIn && styles.on]}
      accessibilityRole="button"
      accessibilityLabel={signedIn ? 'Your account' : 'Sign in'}>
      <View style={[styles.head, color]} />
      <View style={[styles.shoulders, color]} />
    </Pressable>
  );
}

type Props = {tablet: boolean; onClose: () => void};

/** Sign-in for someone signed out, and their account once they are in. */
export function Account({tablet, onClose}: Props) {
  const signedIn = useSignedIn();
  if (!signedIn) {
    return (
      <Dialog width={420} closeLabel="Close sign-in" onClose={onClose}>
        <SignIn onClose={onClose} />
      </Dialog>
    );
  }
  const page = <AccountPage inset={tablet} onClose={onClose} />;
  return tablet ? (
    <Dialog width={560} height={560} closeLabel="Close account" onClose={onClose}>
      {page}
    </Dialog>
  ) : (
    page
  );
}

function SignIn({onClose}: {onClose: () => void}) {
  const styles = useThemedStyles(createStyles);
  const [busy, setBusy] = useState<SignInProvider | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const start = async (provider: SignInProvider) => {
    if (!canSignIn) {
      setProblem('Sign-in isn’t available yet.');
      return;
    }
    setBusy(provider);
    setProblem(null);
    try {
      // Once signed in, this gives way to the account page.
      await signIn(provider);
    } catch {
      setProblem('We couldn’t sign you in. Check your connection and try again.');
    }
    setBusy(null);
  };

  return (
    <View style={styles.signIn}>
      <Text style={styles.title} accessibilityRole="header">
        Sign in to post
      </Text>
      <Text style={[styles.text, styles.centered]}>
        You only need an account to post reviews and events. Everything else works without one.
      </Text>
      <ProviderButton provider="apple" busy={busy} onPress={start} />
      <ProviderButton provider="google" busy={busy} onPress={start} />
      {problem ? (
        <Text style={[styles.text, styles.centered, styles.problem]} accessibilityLiveRegion="polite" role="alert">
          {problem}
        </Text>
      ) : null}
      <Pressable onPress={onClose} style={styles.notNow} accessibilityRole="button" accessibilityLabel="Not now">
        <Text style={styles.notNowText}>Not now</Text>
      </Pressable>
    </View>
  );
}

type ProviderProps = {
  provider: SignInProvider;
  busy: SignInProvider | null;
  onPress: (provider: SignInProvider) => void;
};

/** Apple's in black and Google's in white, as both companies ask, and the same size. */
function ProviderButton({provider, busy, onPress}: ProviderProps) {
  const styles = useThemedStyles(createStyles);
  const apple = provider === 'apple';
  const text = `Continue with ${apple ? 'Apple' : 'Google'}`;
  const color = apple ? '#ffffff' : '#1f1f1f';
  return (
    <Pressable
      onPress={() => onPress(provider)}
      disabled={busy !== null}
      style={[styles.provider, apple ? styles.black : styles.white, busy && busy !== provider && styles.idle]}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{disabled: busy !== null, busy: busy === provider}}>
      {busy === provider ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          {apple ? (
            // Apple's own font has its logo at this code point; other phones do not.
            Platform.OS === 'ios' ? <Text style={styles.apple}>{'\uF8FF'}</Text> : null
          ) : (
            <Image source={require('../assets/google.png')} style={styles.google} />
          )}
          <Text style={[styles.providerText, {color}]}>{text}</Text>
        </>
      )}
    </Pressable>
  );
}

function AccountPage({inset, onClose}: {inset: boolean; onClose: () => void}) {
  const styles = useThemedStyles(createStyles);
  const [deleting, setDeleting] = useState(false);
  return (
    <Page
      title="Your account"
      closeLabel="Close account"
      onClose={onClose}
      inset={inset}
      footer={
        <InkButton
          text="Sign out"
          onPress={() => {
            // Signed out on this device at once; telling the server can finish later.
            signOut();
            onClose();
          }}
        />
      }>
      <View style={styles.box}>
        <Text style={styles.heading}>You’re signed in</Text>
        <Text style={styles.text}>
          Posting isn’t open yet. When it is, you’ll choose the name people see on your reviews and events.
        </Text>
      </View>
      <View style={styles.box}>
        <Text style={styles.heading}>Delete account</Text>
        {deleting ? (
          <Text style={styles.text} accessibilityLiveRegion="polite">
            Deleting an account isn’t available in this version yet.
          </Text>
        ) : (
          <>
            <Text style={styles.text}>This removes your account and everything you’ve posted.</Text>
            <Pressable
              onPress={() => setDeleting(true)}
              style={styles.delete}
              accessibilityRole="button"
              accessibilityLabel="Delete account">
              <Text style={[styles.notNowText, styles.problem]}>Delete account</Text>
            </Pressable>
          </>
        )}
      </View>
    </Page>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    round: {
      width: 44,
      height: 44,
      borderRadius: 22,
      ...inked(theme),
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    on: {backgroundColor: HIGHLIGHT},
    head: {width: 10, height: 10, borderRadius: 5, borderWidth: 2.5},
    shoulders: {
      width: 18,
      height: 9,
      borderWidth: 2.5,
      borderTopLeftRadius: 9,
      borderTopRightRadius: 9,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
    },
    signIn: {paddingTop: 26, paddingHorizontal: 22, paddingBottom: 10, gap: 14},
    title: {...ROUNDED, fontSize: 25, lineHeight: 31, fontWeight: '800', textAlign: 'center', color: theme.text},
    text: {...ROUNDED, fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.textSoft},
    centered: {textAlign: 'center'},
    problem: {color: theme.error},
    provider: {
      minHeight: 50,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderWidth: 2.5,
      borderColor: theme.ink,
      borderRadius: 25,
    },
    black: {backgroundColor: '#000000'},
    white: {backgroundColor: '#ffffff'},
    idle: {opacity: 0.45},
    providerText: {fontSize: 17, fontWeight: '600'},
    apple: {fontSize: 20, lineHeight: 24, color: '#ffffff'},
    google: {width: 20, height: 20},
    notNow: {minHeight: 48, alignItems: 'center', justifyContent: 'center'},
    notNowText: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.link},
    box: {gap: 6, padding: 14, borderRadius: 18, backgroundColor: theme.fill},
    heading: {...ROUNDED, fontSize: 16, fontWeight: '800', color: theme.text},
    delete: {minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start'},
  });
