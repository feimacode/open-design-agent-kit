import React, { useState } from 'react';
import { TrendingUp, Users, DollarSign } from 'lucide-react';

const PLANS = [
  { name: 'Starter', price: 9, users: 120 },
  { name: 'Team', price: 29, users: 48 },
  { name: 'Business', price: 99, users: 12 },
];

export default function PricingDashboard() {
  const [yearly, setYearly] = useState(false);
  const factor = yearly ? 10 : 1;
  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Plans overview</h1>
        <button onClick={() => setYearly(!yearly)} className="rounded-lg bg-indigo-600 px-4 py-2 text-white">
          {yearly ? 'Show monthly' : 'Show yearly'}
        </button>
      </header>
      <div className="grid grid-cols-3 gap-4">
        {PLANS.map((p) => (
          <div key={p.name} className="rounded-xl bg-white p-5 shadow">
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <p className="flex items-center gap-2 text-3xl"><DollarSign size={20} />{p.price * factor}</p>
            <p className="flex items-center gap-2 text-slate-500"><Users size={16} />{p.users} customers</p>
            <p className="flex items-center gap-2 text-emerald-600"><TrendingUp size={16} />growing</p>
          </div>
        ))}
      </div>
    </div>
  );
}
