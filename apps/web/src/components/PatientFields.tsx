import { useState } from 'react';

export function PatientFields() {
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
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
        />
      </label>
      <label className="block">
        Age in years (required)
        <input
          className={input}
          name="ageYears" required step={1}
          type="number"
          min={1}
          max={120}
          inputMode="numeric"
        />
      </label>
      <label className="block">
        State or union territory
        <input
          className={input}
          name="state"
          required
          minLength={2}
          maxLength={100}
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setDistrict('');
          }}
        />
      </label>
      <label className="block">
        District
        <input
          className={input}
          name="district"
          required
          minLength={2}
          maxLength={100}
          disabled={state.trim().length < 2}
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
        />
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
        />
      </label>
      <label className="block">
        Email (optional)
        <input className={input} name="email" type="email" autoComplete="email" />
      </label>
    </fieldset>
  );
}

export function patientDetails(form: EventTarget) {
  const data = new FormData(form as HTMLFormElement);
  return Object.fromEntries(Array.from(data.entries()).filter(([, value]) => value !== ''));
}
