'use client';

import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  DIETARY_RESTRICTIONS_MAX_LENGTH,
  type Attendee,
  type AttendeeResponse,
  type Invite,
  type RsvpChoice,
  type RsvpSubmitResult,
} from '@/data/types';

interface RsvpFormProps {
  invite: Invite;
  attendees: Attendee[];
}

/**
 * `''` means no answer: the guest has not picked one (also how a stored `null`
 * renders). Leaving someone blank is valid -- a guest answers only for the
 * people they can speak for -- and persists as `null`.
 */
type Choice = RsvpChoice;

/** Selectable answers, in display order. `''` is a state, not a choice. */
const CHOICES = ['yes', 'no'] as const;
type SelectableChoice = (typeof CHOICES)[number];

const ATTENDING_LABEL_KEYS: Record<SelectableChoice, string> = {
  yes: 'attendingYes',
  no: 'attendingNo',
};

const COCKTAIL_LABEL_KEYS: Record<SelectableChoice, string> = {
  yes: 'cocktailYes',
  no: 'cocktailNo',
};

interface ResponseValue {
  id: string;
  name: string;
  extended: boolean;
  going: Choice;
  attending_cocktail: Choice;
  dietary_restrictions: string;
}

function toChoice(value: boolean | null): Choice {
  if (value === true) return 'yes';
  if (value === false) return 'no';
  return '';
}

function toBoolean(choice: Choice): boolean | null {
  if (choice === 'yes') return true;
  if (choice === 'no') return false;
  return null; // '' means "no answer yet"
}

interface ChoiceGroupProps {
  name: string;
  value: Choice;
  labels: Record<SelectableChoice, string>;
  disabled: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

function ChoiceGroup({ name, value, labels, disabled, onChange }: ChoiceGroupProps) {
  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {CHOICES.map((val) => (
        <label
          key={val}
          className={`flex ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'} items-center justify-center rounded-md border px-4 py-2 text-center text-body transition-colors ${
            value === val
              ? 'border-primary bg-muted text-primary'
              : 'border-soft-apricot text-foreground hover:border-primary'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={val}
            checked={value === val}
            disabled={disabled}
            onChange={onChange}
            className="sr-only"
          />
          {labels[val]}
        </label>
      ))}
    </div>
  );
}

export default function RsvpForm({ invite, attendees }: RsvpFormProps) {
  const t = useTranslations('rsvp');
  const [result, setResult] = useState<RsvpSubmitResult | null>(null);
  const [submitError, setSubmitError] = useState(false);

  // Derived from the loaded data, not from live form state, so the notice does
  // not flicker while the guest is choosing. An untouched invite is pending for
  // everyone by definition, which is not news -- only nag on a return visit.
  const answeredAtLoad = attendees.filter((a) => a.going !== null).length;
  const pendingAtLoad = attendees.length - answeredAtLoad;
  const returningIncomplete = pendingAtLoad > 0 && answeredAtLoad > 0;
  const hasExtendedAttendee = attendees.some((attendee) => attendee.extended);

  const attendingLabels: Record<SelectableChoice, string> = {
    yes: t(ATTENDING_LABEL_KEYS.yes),
    no: t(ATTENDING_LABEL_KEYS.no),
  };
  const cocktailLabels: Record<SelectableChoice, string> = {
    yes: t(COCKTAIL_LABEL_KEYS.yes),
    no: t(COCKTAIL_LABEL_KEYS.no),
  };

  const formik = useFormik<{ responses: ResponseValue[] }>({
    initialValues: {
      responses: attendees.map((a) => ({
        id: a.id,
        name: a.name,
        extended: a.extended,
        going: toChoice(a.going),
        attending_cocktail: toChoice(a.attending_cocktail),
        dietary_restrictions: a.dietary_restrictions ?? '',
      })),
    },
    validationSchema: Yup.object({
      responses: Yup.array()
        .of(
          Yup.object({
            // Blank is allowed: a guest answers only for the people they can
            // speak for, and anyone left blank persists as `null`.
            going: Yup.string().oneOf([...CHOICES, '']),
            attending_cocktail: Yup.string().when('going', {
              is: 'yes',
              then: (schema) =>
                schema.oneOf([...CHOICES], t('cocktailRequired')).required(t('cocktailRequired')),
              otherwise: (schema) => schema.notRequired(),
            }),
            dietary_restrictions: Yup.string().max(
              DIETARY_RESTRICTIONS_MAX_LENGTH,
              t('dietaryTooLong', { max: DIETARY_RESTRICTIONS_MAX_LENGTH }),
            ),
          }),
        )
        // A form where everyone is blank would write nothing but a
        // timestamp, so require at least one real answer to send.
        .test('at-least-one-answered', t('atLeastOneRequired'), (rows) =>
          (rows ?? []).some((r) => r?.going === 'yes' || r?.going === 'no'),
        ),
    }),
    onSubmit: async (values) => {
      setSubmitError(false);
      const responses: AttendeeResponse[] = values.responses.map((r) => {
        const attending = r.going === 'yes';
        return {
          id: r.id,
          going: toBoolean(r.going),
          attending_cocktail: attending ? toBoolean(r.attending_cocktail) : null,
          dietary_restrictions: attending
            ? r.dietary_restrictions.trim() || null
            : null,
        };
      });
      try {
        const res = await fetch('/api/rsvp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inviteId: invite.id, responses }),
        });
        const data = (await res.json()) as { ok: boolean } & Partial<RsvpSubmitResult>;
        if (!res.ok || !data.ok) throw new Error('submit failed');
        setResult({ completed: data.completed ?? true, pending: data.pending ?? [] });
      } catch {
        setSubmitError(true);
      }
    },
  });

  if (result) {
    return (
      <div className="rounded-lg bg-white p-8 text-center shadow-sm">
        {result.completed ? (
          <>
            <p className="text-heading font-semibold text-primary">{t('thankYou')}</p>
            <p className="mt-2 text-body text-foreground">{t('confirmationMessage')}</p>
          </>
        ) : (
          <>
            <p className="text-heading font-semibold text-primary">{t('partialThankYou')}</p>
            <p className="mt-2 text-body text-foreground">
              {t('partialConfirmationMessage', { names: result.pending.join(', ') })}
            </p>
            <p className="mt-2 text-body text-foreground">{t('returnToFinish')}</p>
          </>
        )}
      </div>
    );
  }

  const greetingName = attendees.map((a) => a.name).join(', ');

  // Yup puts the array-level test's message on `errors.responses` as a plain
  // string, and the per-attendee errors there as an array -- they never
  // coexist, so narrow before indexing.
  const responseErrors = Array.isArray(formik.errors.responses)
    ? formik.errors.responses
    : undefined;
  const formLevelError =
    typeof formik.errors.responses === 'string' ? formik.errors.responses : undefined;

  return (
    <form
      onSubmit={formik.handleSubmit}
      className="space-y-6 rounded-lg bg-white p-8 shadow-sm"
    >
      <p className="rounded-md bg-muted px-4 py-3 text-body text-primary">{t('closedMessage')}</p>

      {returningIncomplete && (
        <p className="rounded-md bg-muted px-4 py-3 text-body text-primary">
          {t('incompleteNotice', { count: pendingAtLoad })}
        </p>
      )}

      <div>
        <p className="text-body text-foreground">{t('inviteGreeting', { name: greetingName })}</p>
        <p className="mt-2 text-body text-foreground">{t('leaveBlankHint')}</p>
      </div>

      {formik.values.responses.map((r, i) => {
        const entry = responseErrors?.[i];
        const fieldErrors =
          entry && typeof entry === 'object'
            ? (entry as {
                going?: string;
                attending_cocktail?: string;
                dietary_restrictions?: string;
              })
            : undefined;
        const fieldTouched = formik.touched.responses?.[i] as
          | { going?: boolean; attending_cocktail?: boolean; dietary_restrictions?: boolean }
          | undefined;
        const answered = r.going !== '';
        const canEdit = r.extended;

        return (
          <div key={r.id} className="rounded-md border border-soft-apricot p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-body font-semibold text-primary">{r.name}</p>
              {answered && canEdit ? (
                // Only `going` is reset: cocktail and dietary inputs are hidden
                // (and sent as null) until they accept again, so a mistaken
                // clear doesn't throw away a typed dietary note.
                <button
                  type="button"
                  onClick={() => formik.setFieldValue(`responses[${i}].going`, '')}
                  className="text-body text-foreground underline underline-offset-2 transition-colors hover:text-primary"
                >
                  {t('clearAnswer')}
                </button>
              ) : (
                <span className="text-body italic text-foreground">{t('pendingBadge')}</span>
              )}
            </div>

            {/* Attending the wedding -- accept or decline, or leave blank */}
            <div className="mt-3">
              <label className="block text-body font-medium text-foreground">
                {t('attendingLabel')}
              </label>
              <ChoiceGroup
                name={`responses[${i}].going`}
                value={r.going}
                labels={attendingLabels}
                disabled={!canEdit}
                onChange={formik.handleChange}
              />
              {fieldTouched?.going && fieldErrors?.going && (
                <p className="mt-1 text-body text-vibrant-coral">{fieldErrors.going}</p>
              )}
            </div>

            {/* Shown only when attending: nothing to ask a guest who is
                declining or hasn't answered yet. */}
            {r.going === 'yes' && (
              <>
                {/* Cocktail hour (required once attending) */}
                <div className="mt-3">
                  <label className="block text-body font-medium text-foreground">
                    {t('cocktailLabel')}
                  </label>
                  <ChoiceGroup
                    name={`responses[${i}].attending_cocktail`}
                    value={r.attending_cocktail}
                    labels={cocktailLabels}
                    disabled={!canEdit}
                    onChange={formik.handleChange}
                  />
                  {fieldTouched?.attending_cocktail && fieldErrors?.attending_cocktail && (
                    <p className="mt-1 text-body text-vibrant-coral">
                      {fieldErrors.attending_cocktail}
                    </p>
                  )}
                </div>

                {/* Dietary restrictions (optional) */}
                <div className="mt-3">
                  <label
                    htmlFor={`responses[${i}].dietary_restrictions`}
                    className="block text-body font-medium text-foreground"
                  >
                    {t('dietaryLabel')}
                  </label>
                  <textarea
                    id={`responses[${i}].dietary_restrictions`}
                    name={`responses[${i}].dietary_restrictions`}
                    rows={2}
                    maxLength={DIETARY_RESTRICTIONS_MAX_LENGTH}
                    placeholder={t('dietaryPlaceholder')}
                    value={r.dietary_restrictions}
                    disabled={!canEdit}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className="mt-2 w-full rounded-md border border-soft-apricot px-4 py-2 text-body text-foreground outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                  {fieldTouched?.dietary_restrictions && fieldErrors?.dietary_restrictions && (
                    <p className="mt-1 text-body text-vibrant-coral">
                      {fieldErrors.dietary_restrictions}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}

      {formik.submitCount > 0 && formLevelError && (
        <p className="text-body text-vibrant-coral">{formLevelError}</p>
      )}

      {submitError && (
        <p className="text-body text-vibrant-coral">{t('submitError')}</p>
      )}

      <button
        type="submit"
        disabled={formik.isSubmitting || !hasExtendedAttendee}
        className="w-full rounded-full bg-primary px-8 py-3 text-body font-medium text-white transition-colors hover:bg-primary/80 disabled:opacity-50"
      >
        {formik.isSubmitting ? t('submitting') : t('submit')}
      </button>
    </form>
  );
}
