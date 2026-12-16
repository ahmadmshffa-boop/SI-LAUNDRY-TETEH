import React from 'react';
import { Search, XCircle } from 'lucide-react';

export default function AccountSearch({ value, onChange }) {
  return (
    <div className="searchbox">
      <Search size={17} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Cari nama lengkap, email, atau username..."
        aria-label="Cari akun pengguna"
      />
      {value && (
        <button
          type="button"
          className="icon-btn"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian akun"
        >
          <XCircle size={15} />
        </button>
      )}
    </div>
  );
}
