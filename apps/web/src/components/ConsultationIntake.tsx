'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Video } from 'lucide-react';
import { webApi } from '@/lib/api';

export type Intake = {
  patientAgeYears: number;
  symptoms: string;
  duration: string;
  allergies: string;
  currentMedicines: string;
  medicalHistory: string;
  isPregnantOrBreastfeeding: boolean;
  guardianName?: string;
  guardianRelation?: string;
};

const input =
  'mt-2 block w-full rounded-xl border border-forest-900/25 bg-white px-3 py-3 text-base font-normal text-ink-900';
const box = 'card-surface space-y-5 p-5 sm:p-7';
const title = 'font-serif text-xl font-semibold text-forest-900';
const choice =
  'flex cursor-pointer items-center gap-2 rounded-xl border border-cream-300 bg-white px-4 py-3 text-sm font-medium has-[:checked]:border-forest-700 has-[:checked]:bg-forest-50';
const radio = 'h-5 w-5 shrink-0 accent-forest-800';

function HistoryQuestion({
  name,
  question,
  hint,
}: {
  name: string;
  question: string;
  hint: string;
}) {
  const [answer, setAnswer] = useState('');
  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">{question}</legend>
      <div className="flex flex-wrap gap-2">
        {['No', 'Yes', 'Not sure'].map((value) => (
          <label key={value} className={choice}>
            <input
              type="radio"
              required
              className={radio}
              name={name + 'Answer'}
              value={value}
              checked={answer === value}
              onChange={() => setAnswer(value)}
            />
            {value}
          </label>
        ))}
      </div>
      {answer === 'Yes' && (
        <label className="block text-sm text-ink-700">
          {hint}
          <textarea
            required
            rows={2}
            name={name}
            maxLength={1000}
            className={input}
          />
        </label>
      )}
    </fieldset>
  );
}

export function ConsultationIntake({
  onSubmit,
  busy,
  error,
  patient,
}: {
  onSubmit: (data: Intake) => Promise<void>;
  busy: boolean;
  error: string;
  patient: string | null;
}) {
  const [safe, setSafe] = useState('');
  const [age, setAge] = useState('');
  const [invalid, setInvalid] = useState('');
  const minor = age !== '' && Number(age) < 18;
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (safe !== 'clear' || !patient || busy) return;
    const data = new FormData(e.currentTarget);
    const read = (key: string) => String(data.get(key) ?? '').trim();
    const details = (key: string) =>
      read(key + 'Answer') === 'Yes'
        ? read(key)
        : read(key + 'Answer') === 'No'
          ? 'None reported'
          : 'Not sure';
    if (read('symptoms').length < 5 || !read('duration'))
      return setInvalid('Describe the main concern and when it started.');
    if (
      minor &&
      (read('guardianName').length < 2 || read('guardianRelation').length < 2)
    )
      return setInvalid(
        'Enter the guardian’s name and relationship to the patient.',
      );
    if (
      ['medicalHistory', 'currentMedicines', 'allergies'].some(
        (key) => !details(key),
      )
    )
      return setInvalid('Please add details for each Yes answer.');
    setInvalid('');
    void onSubmit({
      patientAgeYears: Number(age),
      symptoms: read('symptoms'),
      duration: read('duration'),
      medicalHistory: details('medicalHistory'),
      allergies: details('allergies'),
      currentMedicines: details('currentMedicines'),
      isPregnantOrBreastfeeding: read('pregnancy') === 'yes',
      ...(minor
        ? {
            guardianName: read('guardianName'),
            guardianRelation: read('guardianRelation'),
          }
        : {}),
    });
  }
  return (
    <form onSubmit={submit} className="space-y-5 text-ink-900">
      <section className={box}>
        <h2 className={title}>1. Check for urgent symptoms</h2>
        <fieldset>
          <legend className="font-medium">
            Is the patient experiencing any of these right now?
          </legend>
          <ul className="my-4 grid list-disc gap-2 pl-5 text-sm leading-6 text-ink-700 sm:grid-cols-2">
            <li>Chest pain</li>
            <li>Difficulty breathing</li>
            <li>Severe bleeding</li>
            <li>Loss of consciousness or signs of a stroke</li>
            <li>Thoughts of suicide</li>
          </ul>
          <div className="flex flex-wrap gap-3">
            <label className={choice}>
              <input
                className={radio}
                type="radio"
                disabled={busy}
                name="safety"
                required
                onChange={() => setSafe('urgent')}
              />
              Yes, or I’m unsure
            </label>
            <label className={choice}>
              <input
                className={radio}
                type="radio"
                disabled={busy}
                name="safety"
                required
                onChange={() => setSafe('clear')}
              />
              None of these
            </label>
          </div>
        </fieldset>
        {safe === 'urgent' && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle size={20} />
              Get emergency help now
            </p>
            <p className="my-2">
              Do not wait for a video call. Call emergency services or go to the
              nearest emergency department.
            </p>
            <a
              className="inline-block rounded-lg bg-red-800 px-5 py-3 font-semibold text-white"
              href="tel:112"
            >
              Call 112
            </a>
          </div>
        )}
        {!patient && safe === 'clear' && (
          <p>Sign in above to share your details with the doctor.</p>
        )}
      </section>
      {patient && (
        <fieldset
          disabled={busy || safe !== 'clear'}
          hidden={safe !== 'clear'}
          className="min-w-0 space-y-5"
        >
          <section className={box}>
            <h2 className={title}>2. About the patient</h2>
            <label className="block font-medium">
              Patient’s age in completed years
              <input
                required
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                step={1}
                placeholder="Enter age"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className={input + ' max-w-xs'}
              />
            </label>
            {minor && (
              <div className="grid gap-4 rounded-xl bg-cream-100 p-4 sm:grid-cols-2">
                <p className="text-sm sm:col-span-2">
                  For patients under 18, a parent or guardian must be present.
                </p>
                <label>
                  Parent or guardian’s full name
                  <input
                    className={input}
                    name="guardianName"
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </label>
                <label>
                  Relationship to patient
                  <input
                    className={input}
                    name="guardianRelation"
                    required
                    minLength={2}
                    maxLength={60}
                  />
                </label>
              </div>
            )}
            <fieldset>
              <legend className="font-medium">
                Is the patient pregnant or breastfeeding?
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className={choice}>
                  <input
                    className={radio}
                    type="radio"
                    name="pregnancy"
                    required
                    value="yes"
                  />
                  Yes
                </label>
                <label className={choice}>
                  <input
                    className={radio}
                    type="radio"
                    name="pregnancy"
                    required
                    value="no"
                  />
                  No or not applicable
                </label>
              </div>
            </fieldset>
          </section>
          <section className={box}>
            <h2 className={title}>3. What brings you here?</h2>
            <label className="block font-medium">
              What is the main health concern?
              <span className="mt-1 block text-sm font-normal text-ink-700">
                Describe what you feel, where it hurts and whether it is getting
                worse. You can write in your own language.
              </span>
              <textarea
                className={input}
                required
                name="symptoms"
                minLength={5}
                maxLength={2000}
                rows={3}
              />
            </label>
            <label className="block font-medium">
              When did it start?
              <input
                className={input}
                required
                name="duration"
                maxLength={80}
                placeholder="For example, yesterday or 2 weeks ago"
              />
            </label>
          </section>
          <section className={box}>
            <h2 className={title}>4. Health history and medicines</h2>
            <HistoryQuestion
              question="Any ongoing health conditions or past major illnesses?"
              hint="List conditions such as diabetes or high blood pressure and any major operations."
              name="medicalHistory"
            />
            <HistoryQuestion
              question="Any medicines, herbs or supplements being taken now?"
              hint="List their names and doses, if known. You can also show the packets on camera."
              name="currentMedicines"
            />
            <HistoryQuestion
              question="Any known allergies or reactions to medicines or food?"
              hint="What caused the reaction and what happened?"
              name="allergies"
            />
          </section>
          <section key={minor ? 'guardian' : 'adult'} className={box}>
            <h2 className={title}>5. Before joining</h2>
            <label className="flex items-start gap-3">
              <input required type="checkbox" className={radio} />
              <span>
                I confirm the patient’s identity and age.
                {minor &&
                  ' I am the parent or guardian and will be present during the call.'}
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input required type="checkbox" className={radio} />
              <span>
                I agree to a video consultation and to sharing these details
                with the treating doctor. Calls are not recorded by default.
              </span>
            </label>
            <p className="text-sm text-ink-700">
              Have your reports ready. Allow camera and microphone access when
              prompted.
            </p>
            {(error || invalid) && (
              <p role="alert" className="font-medium text-red-700">
                {invalid || error}
              </p>
            )}
            <button type="submit" className="btn-primary w-full gap-2 !py-4">
              <Video size={19} />
              {busy ? 'Joining…' : 'Join free video consultation'}
            </button>
          </section>
        </fieldset>
      )}
    </form>
  );
}

export function DoctorIntake({ id }: { id: string }) {
  const [info, setInfo] = useState<Omit<Intake, 'duration'>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    webApi
      .get<Omit<Intake, 'duration'>>('/consultations/' + encodeURIComponent(id))
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);
  return (
    <details className="card-surface p-5">
      <summary className="cursor-pointer font-semibold text-forest-900">
        Patient’s answers before the call
      </summary>
      {info ? (
        <dl className="mt-4 grid gap-4 break-words sm:grid-cols-2">
          {[
            ['Age', info.patientAgeYears + ' years'],
            [
              'Pregnant or breastfeeding',
              info.isPregnantOrBreastfeeding ? 'Yes' : 'No or not applicable',
            ],
            ['Concern and duration', info.symptoms],
            ['Health history', info.medicalHistory],
            ['Medicines', info.currentMedicines],
            ['Allergies', info.allergies],
            ...(info.guardianName
              ? [
                  [
                    'Guardian',
                    info.guardianRelation
                      ? `${info.guardianName} (${info.guardianRelation})`
                      : info.guardianName,
                  ],
                ]
              : []),
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd className="whitespace-pre-line">{value || 'Not provided'}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>
          {failed
            ? 'Answers unavailable. Confirm details with the patient.'
            : 'Loading…'}
        </p>
      )}
    </details>
  );
}
