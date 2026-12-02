import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { formatINR } from '../../lib/format';

export default function BudgetSplitDonut({
  essentialINR,
  optionalINR,
  taxINR,
  contingencyINR,
}: {
  essentialINR: number;
  optionalINR: number;
  taxINR: number;
  contingencyINR: number;
}) {
  const data = [
    { name: 'Essential Bodywork', value: essentialINR, color: '#142B45' },
    { name: 'Optional Upgrades', value: optionalINR, color: '#F28C28' },
    { name: 'GST (18%)', value: taxINR, color: '#0E2035' },
    { name: 'Contingency (5%)', value: contingencyINR, color: '#94A3B8' },
  ].filter((d) => d.value > 0);

  return (
    <div className="w-full space-y-3">
      <div className="h-[190px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={78}
              paddingAngle={2}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                  stroke="none"
                  strokeWidth={0}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: unknown) => formatINR(Number(value))}
              contentStyle={{
                backgroundColor: '#0E2035',
                border: '1px solid rgba(242,140,40,0.4)',
                borderRadius: '8px',
                color: '#FFFFFF',
                fontSize: '12px',
              }}
              itemStyle={{ color: '#F28C28' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {data.map((d) => (
          <div key={d.name} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-700 truncate">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-[#142B45]/15"
                style={{ backgroundColor: d.color }}
                aria-hidden="true"
              />
              <span className="truncate">{d.name}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#142B45] shrink-0">
              {formatINR(d.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
