import { useState } from 'react';

export default function PasswordInput({ label, ...props }) {
  const [show, setShow] = useState(false);
  const field = (
    <span className="pw">
      <input {...props} type={show ? 'text' : 'password'} />
      <button type="button" className="reveal" aria-pressed={show}
        aria-label={show ? 'Hide password' : 'Show password'}
        onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
    </span>
  );
  return label ? <label>{label}{field}</label> : field;
}
