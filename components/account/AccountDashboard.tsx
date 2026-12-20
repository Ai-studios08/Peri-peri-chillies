'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSignOut } from '@/components/auth/useSignOut';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCircle2,
  XCircle,
} from 'lucide-react';
import { StatusPill } from '@/components/admin/StatusPill';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { formatDateForDisplay, getTodayKolkataDateString } from '@/lib/date-time';
import type { ReservationRecord } from '@/lib/repositories/reservations';

interface AccountDashboardProps {
  initialUser: {
    id: string;
    name: string;
    email: string;
    phoneE164: string | null;
    role: 'customer' | 'staff' | 'admin';
  };
  initialReservations: ReservationRecord[];
}

export function AccountDashboard({
  initialUser,
  initialReservations,
}: AccountDashboardProps) {
  const router = useRouter();
  const [name, setName] = useState(initialUser.name);
  const [phoneDigits, setPhoneDigits] = useState(
    initialUser.phoneE164?.replace(/^\+91/, '') ?? '',
  );
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const [reservations, setReservations] = useState<ReservationRecord[]>(
    initialReservations,
  );
  const [cancelTarget, setCancelTarget] = useState<ReservationRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reschedId, setReschedId] = useState<string | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('19:00');
  const [reschedSaving, setReschedSaving] = useState(false);
  const [reschedErr, setReschedErr] = useState<string | null>(null);
  const [reschedMsg, setReschedMsg] = useState<string | null>(null);
  const [bookingErr, setBookingErr] = useState<string | null>(null);
  const { signingOut, signOutError, handleSignOut } = useSignOut();

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    setProfileErr(null);

    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone: phoneDigits }),
      });
      const payload = (await res.json()) as {
        error?: string;
        user?: { name: string; phoneE164: string | null };
      };
      if (!res.ok || !payload.user) {
        setProfileErr(payload.error || 'Could not update profile.');
        return;
      }
      setName(payload.user.name);
      setPhoneDigits(payload.user.phoneE164?.replace(/^\+91/, '') ?? '');
      setProfileMsg('Profile updated.');
      router.refresh();
    } catch {
      setProfileErr('Network error while saving profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    setPwErr(null);

    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const payload = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setPwErr(payload.error || 'Could not update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg(payload.message || 'Password updated.');
    } catch {
      setPwErr('Network error while updating password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setBookingErr(null);
    try {
      const res = await fetch(`/api/reservations/${cancelTarget.id}/cancel`, {
        method: 'POST',
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: ReservationRecord;
      };
      if (!res.ok || !payload.reservation) {
        setBookingErr(payload.error || 'Could not cancel request.');
        return;
      }
      setReservations((prev) =>
        prev.map((item) =>
          item.id === payload.reservation!.id ? payload.reservation! : item,
        ),
      );
      if (reschedId === cancelTarget.id) setReschedId(null);
      setReschedMsg(null);
    } catch {
      setBookingErr('Network error while cancelling request.');
    } finally {
      setCancelTarget(null);
      setCancelling(false);
    }
  };

  const handleOpenReschedule = (item: ReservationRecord) => {
    setBookingErr(null);
    setReschedId(item.id);
    setReschedDate(item.reservationDate);
    setReschedTime(item.arrivalTime);
    setReschedErr(null);
    setReschedMsg(null);
  };

  const handleSubmitReschedule = async (
    e: React.FormEvent<HTMLFormElement>,
    item: ReservationRecord,
  ) => {
    e.preventDefault();
    setReschedSaving(true);
    setReschedErr(null);
    setReschedMsg(null);
    try {
      const res = await fetch(`/api/reservations/${item.id}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: reschedDate,
          time: reschedTime,
          version: item.version,
        }),
      });
      const payload = (await res.json()) as {
        error?: string;
        reservation?: ReservationRecord;
      };
      if (!res.ok || !payload.reservation) {
        setReschedErr(
          payload.error || 'Could not reschedule. Your original booking is unchanged.',
        );
        return;
      }
      setReservations((prev) =>
        prev.map((row) => (row.id === payload.reservation!.id ? payload.reservation! : row)),
      );
      setReschedId(null);
      setReschedMsg(
        `Updated ${payload.reservation.referenceCode} to ${formatDateForDisplay(payload.reservation.reservationDate)} at ${payload.reservation.arrivalTimeLabel} IST.`,
      );
    } catch {
      setReschedErr('Network error while rescheduling. Your original booking is unchanged.');
    } finally {
      setReschedSaving(false);
    }
  };

  return (
    <div className="site-shell page-space space-y-[var(--layout-gap)]">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-warm-white p-4 shadow-xs sm:flex-row sm:p-6 sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-chilli/10 text-chilli">
            <UserCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-[0.14em] text-coffee uppercase">
              {initialUser.role === 'admin'
                ? 'Admin Account'
                : initialUser.role === 'staff'
                  ? 'Staff Operator Account'
                  : 'Customer Account'}
            </p>
            <h1 className="font-display break-words text-2xl font-extrabold text-charcoal sm:text-3xl">
              {name}
            </h1>
            <p className="break-all text-sm text-muted">{initialUser.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {(initialUser.role === 'admin' || initialUser.role === 'staff') && (
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-charcoal px-4 py-2 text-sm font-semibold text-warm-white hover:bg-coffee"
            >
              <ShieldCheck className="h-4 w-4 text-paprika" aria-hidden="true" />
              <span>{initialUser.role === 'staff' ? 'Open Booking Diary' : 'Open Admin Panel'}</span>
            </Link>
          )}
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 text-chilli" aria-hidden="true" />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {signOutError && (
        <p role="alert" className="text-sm font-semibold text-chilli">
          {signOutError}
        </p>
      )}

      <div className="layout-gap grid items-start lg:grid-cols-12">
        {/* Profile Form */}
        <section className="rounded-2xl border border-border bg-warm-white p-4 shadow-xs sm:p-6 lg:col-span-4">
          <h2 className="font-display text-xl font-bold text-charcoal">
            Your Profile
          </h2>
          <p className="mt-1 text-xs text-muted">
            Saved details pre-fill future table and celebration requests.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="acc-name"
                className="mb-1 block text-sm font-semibold text-charcoal"
              >
                Full name
              </label>
              <input
                id="acc-name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="acc-phone"
                className="mb-1 block text-sm font-semibold text-charcoal"
              >
                Mobile number
              </label>
              <div className="flex overflow-hidden rounded-xl border border-border bg-cream/35 focus-within:border-chilli focus-within:bg-warm-white">
                <span className="inline-flex items-center border-r border-border bg-cream-deep/60 px-3 text-sm font-semibold text-charcoal">
                  +91
                </span>
                <input
                  id="acc-phone"
                  type="tel"
                  inputMode="tel"
                  maxLength={12}
                  value={phoneDigits}
                  onChange={(e) => setPhoneDigits(e.target.value)}
                  placeholder="10-digit mobile"
                  className="min-h-[46px] w-full bg-transparent px-3 py-2 text-sm text-charcoal focus:outline-none"
                />
              </div>
            </div>

            {profileErr && (
              <p role="alert" className="text-xs font-medium text-chilli">
                {profileErr}
              </p>
            )}
            {profileMsg && (
              <p
                role="status"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-herb"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{profileMsg}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={profileSaving}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-chilli px-4 py-2.5 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
            >
              {profileSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Save Profile</span>
            </button>
          </form>

          {/* Change Password */}
          <div className="mt-8 border-t border-border pt-6">
            <h3 className="font-display text-lg font-bold text-charcoal">
              Change Password
            </h3>
            <p className="mt-1 text-xs text-muted">
              Updating your password signs out all other active devices.
            </p>
            <form onSubmit={handleChangePassword} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="acc-current-pw"
                  className="mb-1 block text-sm font-semibold text-charcoal"
                >
                  Current password
                </label>
                <input
                  id="acc-current-pw"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="acc-new-pw"
                  className="mb-1 block text-sm font-semibold text-charcoal"
                >
                  New password
                </label>
                <input
                  id="acc-new-pw"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="min-h-[44px] w-full rounded-xl border border-border bg-cream/35 px-3.5 py-2 text-sm text-charcoal focus:border-chilli focus:bg-warm-white focus:outline-none"
                />
              </div>
              {pwErr && (
                <p role="alert" className="text-xs font-medium text-chilli">
                  {pwErr}
                </p>
              )}
              {pwMsg && (
                <p
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-herb"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{pwMsg}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={pwSaving}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-charcoal hover:bg-cream-deep disabled:opacity-60"
              >
                {pwSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Update Password</span>
              </button>
            </form>
          </div>
        </section>

        {/* Customer Bookings */}
        <section className="row-start-1 min-w-0 space-y-4 lg:col-span-8 lg:row-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-charcoal">
                My Table & Celebration Requests
              </h2>
              <p className="text-sm text-muted">
                Only requests created while signed in to this account appear here.
              </p>
            </div>
            <Link
              href="/reservation"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chilli px-4 py-2 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>New Request</span>
            </Link>
          </div>

          {bookingErr && (
            <p
              role="alert"
              className="rounded-xl border border-chilli/30 bg-chilli/5 px-4 py-3 text-sm font-medium text-chilli"
            >
              {bookingErr}
            </p>
          )}
          {reschedMsg && (
            <p
              role="status"
              className="inline-flex w-full items-center gap-2 rounded-xl border border-herb/30 bg-herb/10 px-4 py-3 text-sm font-medium text-charcoal"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-herb" aria-hidden="true" />
              <span>{reschedMsg}</span>
            </p>
          )}

          {reservations.length === 0 ? (
            <div className="rounded-2xl border border-border bg-warm-white p-5 text-center sm:p-10">
              <CalendarCheck className="mx-auto h-8 w-8 text-coffee" aria-hidden="true" />
              <h3 className="font-display mt-3 text-lg font-bold text-charcoal">
                No requests saved yet
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Submit a table reservation or celebration enquiry while signed in to track updates here.
              </p>
              <Link
                href="/reservation"
                className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-chilli px-5 py-2.5 text-sm font-semibold text-warm-white hover:bg-chilli-dark"
              >
                Request a Table
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {reservations.map((item) => {
                const isRescheduling = item.canReschedule && reschedId === item.id;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-border bg-warm-white p-5 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-coffee">
                            {item.referenceCode}
                          </span>
                          <StatusPill status={item.status} />
                          <span className="rounded-full bg-cream-deep px-2.5 py-0.5 text-[11px] font-semibold capitalize text-charcoal">
                            {item.kind}
                          </span>
                        </div>
                        <h3 className="font-display mt-2 text-lg font-bold text-charcoal">
                          {item.occasion} · {item.guests} guest{item.guests === 1 ? '' : 's'}
                        </h3>
                        <p className="text-sm text-muted">
                          {formatDateForDisplay(item.reservationDate)} at {item.arrivalTimeLabel} IST · {item.seating}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.canReschedule && (
                          <button
                            type="button"
                            disabled={reschedSaving || cancelling}
                            aria-expanded={isRescheduling}
                            onClick={() =>
                              isRescheduling ? setReschedId(null) : handleOpenReschedule(item)
                            }
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-cream px-3 py-1.5 text-xs font-semibold text-charcoal hover:bg-cream-deep"
                          >
                            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isRescheduling ? 'Close' : 'Reschedule'}</span>
                          </button>
                        )}
                        {item.canCancel && (
                          <button
                            type="button"
                            disabled={reschedSaving || cancelling}
                            onClick={() => setCancelTarget(item)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-chilli/30 px-3 py-1.5 text-xs font-semibold text-chilli hover:bg-chilli/5"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isRescheduling && (
                      <form
                        onSubmit={(e) => handleSubmitReschedule(e, item)}
                        className="mt-4 grid gap-3 rounded-xl border border-border bg-cream/40 p-3 sm:grid-cols-[minmax(10rem,1.2fr)_1fr_1fr] sm:p-4"
                      >
                        <div>
                          <label htmlFor={`resched-date-${item.id}`} className="mb-1 block text-xs font-semibold text-charcoal">
                            New date
                          </label>
                          <input
                            id={`resched-date-${item.id}`}
                            type="date"
                            min={getTodayKolkataDateString()}
                            disabled={reschedSaving}
                            value={reschedDate}
                            onChange={(e) => setReschedDate(e.target.value)}
                            className="min-h-11 w-full rounded-lg border border-border bg-warm-white px-3 text-sm"
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor={`resched-time-${item.id}`} className="mb-1 block text-xs font-semibold text-charcoal">
                            New time (IST)
                          </label>
                          <input
                            id={`resched-time-${item.id}`}
                            type="time"
                            disabled={reschedSaving}
                            value={reschedTime}
                            onChange={(e) => setReschedTime(e.target.value)}
                            className="min-h-11 w-full rounded-lg border border-border bg-warm-white px-3 text-sm"
                            required
                          />
                        </div>
                        <div className="flex items-end">
                          <button
                            type="submit"
                            disabled={reschedSaving}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-chilli px-4 text-sm font-bold text-warm-white hover:bg-chilli-dark disabled:opacity-60"
                          >
                            {reschedSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            <span>Save new time</span>
                          </button>
                        </div>
                        {reschedErr && (
                          <p role="alert" className="text-xs font-medium text-chilli sm:col-span-3">
                            {reschedErr}
                          </p>
                        )}
                      </form>
                    )}

                    {item.notes && (
                      <p className="mt-3 rounded-lg bg-cream/60 px-3 py-2 text-xs text-charcoal">
                        <strong>Your note:</strong> {item.notes}
                      </p>
                    )}
                    {item.adminNote && (
                      <p className="mt-2 rounded-lg border border-herb/20 bg-herb/10 px-3 py-2 text-xs text-charcoal">
                        <strong>Cafe note:</strong> {item.adminNote}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Cancel this request?"
        description={
          cancelTarget
            ? `Cancel request ${cancelTarget.referenceCode} for ${cancelTarget.guests} guest(s) on ${formatDateForDisplay(cancelTarget.reservationDate)}?`
            : ''
        }
        confirmLabel="Yes, cancel request"
        cancelLabel="Keep booking"
        busy={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
