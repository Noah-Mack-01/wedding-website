import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@/i18n/config';
import PageHeader from '@/components/PageHeader';
import InviteSearch from '@/components/InviteSearch';
import RsvpForm from '@/components/RsvpForm';
import { getInviteById } from '@/lib/rsvp';

interface Props {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ invite?: string }>;
}

export default async function RsvpPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { invite: inviteId } = await searchParams;
  setRequestLocale(locale);

  const t = await getTranslations('rsvp');
  const invitation = inviteId ? await getInviteById(inviteId) : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader title={t('title')} subtitle={invitation ? undefined : t('closedMessage')} />
      <div className="mt-8 space-y-8">
        <InviteSearch invalid={Boolean(inviteId && !invitation)} />
        {invitation && (
          <RsvpForm
            key={invitation.invite.id}
            invite={invitation.invite}
            attendees={invitation.attendees}
          />
        )}
      </div>
    </div>
  );
}
