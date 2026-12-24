import React from 'react';
import Link from 'next/link';
import { Calendar, Clock, Stethoscope } from 'lucide-react';
import { PlaceholderTag } from '@/components/PlaceholderTag';

export const metadata = { title: 'Hospital Services & OPD Appointments' };

export default function HospitalPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            Teaching Hospital & OPD Services
          </h1>
          <p className="mt-1 text-sm text-ink-700">
            OPD/IPD services, Panchakarma therapy, diagnostic lab, and scheduled appointments.
          </p>
        </div>
        <Link href="/free-consultation" className="btn-saffron">
          Need Free Online Consultation (₹0)?
        </Link>
      </header>

      <div className="grid gap-5 md:grid-cols-3">
        {[
          { icon: Stethoscope, title: 'OPD & IPD Care', desc: 'Department consultation schedules and ward timings.' },
          { icon: Clock, title: 'Panchakarma Unit', desc: 'Available therapies, room capacities, and doctor supervision details.' },
          { icon: Calendar, title: 'Diagnostic Laboratory', desc: 'Available investigations, sample timings, and tariff.' },
        ].map((item) => (
          <div key={item.title} className="card-surface p-6">
            <item.icon className="h-5 w-5 text-forest-900" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-lg font-semibold text-forest-900">{item.title}</h2>
            <p className="mt-1 text-sm text-ink-700">{item.desc}</p>
            <div className="mt-3"><PlaceholderTag /></div>
          </div>
        ))}
      </div>

      <section className="card-surface p-6">
        <h2 className="font-serif text-xl font-semibold text-forest-900">
          Book OPD Appointment
        </h2>
        <p className="mt-2 text-sm text-ink-700">
          Sign in with your mobile number to view available doctor slots, book for yourself or a
          registered family member, and track your queue token. Receptionists manage queue status
          only and never see clinical notes.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/login" className="btn-primary">Sign In with Mobile OTP</Link>
          <Link href="/portal" className="btn-secondary">Open Patient Portal</Link>
        </div>
      </section>
    </div>
  );
}
