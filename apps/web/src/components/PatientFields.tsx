'use client';

import { useState } from 'react';
import { INDIA_STATES, INDIA_STATES_AND_DISTRICTS } from '@/lib/india-locations';

export function PatientFields() {
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const districts = INDIA_STATES_AND_DISTRICTS[state] ?? [];

  const input =
    'mt-1 block w-full rounded-lg border border-cream-300 bg-white px-3 py-3 text-base text-forest-900';

  return (
    <fieldset className="w-full min-w-0 space-y-3 text-left text-sm font-medium text-forest-900">
      <legend className="font-bold">First visit? Tell us about yourself</legend>
      <label className="block">
        Full name
        <input
          className={input}
          name="fullName"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          placeholder="Enter full name"
        />
      </label>
      <label className="block">
        Age in years (required)
        <input
          className={input}
          name="ageYears"
          required
          step={1}
          type="number"
          min={1}
          max={120}
          inputMode="numeric"
          placeholder="e.g. 42 (for infants under 1 yr, enter 1 and note months in intake)"
        />
      </label>
      <label className="block">
        State or union territory
        <select
          className={input}
          name="state"
          required
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setDistrict('');
          }}
        >
          <option value="">Select state / UT</option>
          {INDIA_STATES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        District
        <input
          className={input}
          name="district"
          list="pamch-district-options"
          required
          minLength={2}
          maxLength={100}
          disabled={!state}
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          placeholder={state ? 'Select or type district' : 'Choose state first'}
        />
        <datalist id="pamch-district-options">
          {districts.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </label>
      <label className="block">
        City, town or village
        <input
          key={district}
          className={input}
          name="city"
          required
          minLength={2}
          maxLength={100}
          disabled={district.trim().length < 2}
          placeholder="Type your city, town or village"
        />
      </label>
      <label className="block">
        Email (optional)
        <input
          className={input}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Optional"
        />
      </label>
    </fieldset>
  );
}

export function patientDetails(form: EventTarget) {
  const data = new FormData(form as HTMLFormElement);
  return Object.fromEntries(Array.from(data.entries()).filter(([, value]) => value !== ''));
}
