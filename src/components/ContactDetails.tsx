import React from 'react';
import {Linking, Pressable, StyleSheet, Text, View} from 'react-native';

import type {ContactQuery} from '../api/placeContact';
import {usePlace, usePlaceContact} from '../api/hooks';
import {ROUNDED, type Theme, useThemedStyles} from '../config/theme';

export type ContactSubject = ContactQuery & {
  /** Set when it is one of our own places. */
  placeId?: string;
  /** The address, when the search already gave it. */
  address?: string;
};

/** Where a place is and how to reach it. */
export function ContactDetails({subject}: {subject: ContactSubject}) {
  const styles = useThemedStyles(createStyles);
  const own = usePlace(subject.placeId ?? null).data;
  const lookup = usePlaceContact(subject);

  // What our own record says comes first.
  const address = own?.address ?? subject.address ?? lookup.data?.address;
  const phone = own?.phone ?? lookup.data?.phone;
  const website = webAddress(own?.website ?? lookup.data?.website);
  const pending = lookup.isPending;

  return (
    <>
      <View style={styles.section}>
        <Text style={styles.heading}>Location</Text>
        <Text style={styles.line}>
          {address ?? (pending
              ? 'Looking up…'
              : lookup.isError
                ? 'Address unavailable right now'
                : 'No street address found')}
        </Text>
      </View>
      <View style={styles.section}>
        <Text style={styles.heading}>Contact</Text>
        {phone ? <Link text={readablePhone(phone)} label={`Call ${readablePhone(phone)}`} url={`tel:${phone.replace(/[^\d+]/g, '')}`} /> : null}
        {website ? (
          <Link text={siteName(website)} label={`Open ${siteName(website)}`} url={website} />
        ) : null}
        {phone || website ? null : (
          <Text style={styles.line}>
            {pending
              ? 'Looking up…'
              : lookup.data?.contactKnown
                ? 'No phone or website listed'
                : 'Phone and website unavailable right now'}
          </Text>
        )}
      </View>
    </>
  );
}

function Link({text, label, url}: {text: string; label: string; url: string}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => {
        Linking.openURL(url).catch(() => {});
      }}
      hitSlop={8}
      accessibilityRole="link"
      accessibilityLabel={label}>
      <Text style={styles.link} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

/** "+17734040800" as "(773) 404-0800"; anything else as it came. */
const readablePhone = (phone: string) =>
  phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3');

/** Only web addresses are opened; a bare "example.com" gets its https. */
function webAddress(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const url = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  return /^https?:\/\/[^/\s]+/i.test(url) ? url : null;
}

const siteName = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/[/?#].*$/, '');

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    section: {marginTop: 10, gap: 4},
    heading: {
      ...ROUNDED,
      fontSize: 11,
      fontWeight: '700',
      color: theme.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    line: {...ROUNDED, fontSize: 13, lineHeight: 18, color: theme.textSoft},
    link: {...ROUNDED, fontSize: 14, lineHeight: 20, fontWeight: '800', color: theme.link},
  });
