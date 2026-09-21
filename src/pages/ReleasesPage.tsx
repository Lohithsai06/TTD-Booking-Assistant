import React, { useState, useEffect } from 'react';
import { TTDService, ReleaseRule } from '@/types';
import {
  calculateBookingMonth,
  calculateCountdown,
  calculateNextReleaseDate,
  formatReleaseTime,
  sortReleasesChronologically,
} from '@/utils/dateTime';
import { Sparkles, Clock, CalendarDays } from 'lucide-react';

interface ReleasesPageProps {
  services: TTDService[];
  releaseRules: ReleaseRule[];
}

export const ReleasesPage: React.FC<ReleasesPageProps> = ({ services, releaseRules }) => {
  // Live ticker for seconds countdown
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Map services for fast lookup
  const serviceMap = new Map(services.map((s) => [s.id, s]));

  // Sort release rules chronologically by releaseDay and releaseTime
  const sortedRules = sortReleasesChronologically(releaseRules);

  return (
    <div className="p-4 space-y-3">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">TTD Quota Release Schedules</h2>
          <p className="text-[11px] text-slate-500">Sorted chronologically • Indian Standard Time (IST)</p>
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3 text-xs text-amber-900 flex items-start space-x-2">
        <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">September 2026 Quota Cycle</span>
          <p className="text-[11px] text-amber-800/90 mt-0.5 leading-relaxed">
            Major quota releases for upcoming darshan months (including the 3-month-ahead December 2026
            workflow) are sorted in exact chronological release order below.
          </p>
        </div>
      </div>

      {/* Chronological Release Cards List */}
      <div className="space-y-2.5">
        {sortedRules.map((rule) => {
          const service = serviceMap.get(rule.serviceId);
          if (!service) return null;

          const nextRelease = calculateNextReleaseDate(rule.releaseDay, rule.releaseTime);
          const countdown = calculateCountdown(nextRelease);
          const bookingMonth = calculateBookingMonth(new Date(), rule.bookingMonthOffset);

          return (
            <div
              key={rule.id}
              className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5 hover:border-amber-300 transition-all"
            >
              {/* Release Header with Date & Time */}
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center space-x-1 font-bold text-amber-950 bg-amber-100/90 px-2 py-0.5 rounded text-xs border border-amber-300/80">
                      <CalendarDays className="w-3 h-3 text-amber-700" />
                      <span>
                        {rule.releaseDay} Sep • {formatReleaseTime(rule.releaseTime)}
                      </span>
                    </span>

                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                      {service.category.replace('_', ' ')}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-xs mt-1.5">{service.name}</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    {service.description}
                  </p>
                </div>
              </div>

              {/* Specific Sub-Sevas Tags if present (e.g. Suprabhatam, Kalyanotsavam, etc.) */}
              {service.subSevas && service.subSevas.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {service.subSevas.map((seva) => (
                    <span
                      key={seva}
                      className="text-[10px] bg-slate-50 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded font-medium"
                    >
                      {seva}
                    </span>
                  ))}
                </div>
              )}

              {/* Calculated Booking Month & Live Countdown Box */}
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="text-[11px] text-slate-500">Booking Quota For:</span>
                  <span className="font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded text-[11px] border border-amber-200">
                    {bookingMonth.formatted} ({rule.bookingMonthOffset} mo ahead)
                  </span>
                </div>

                <div className="pt-1.5 border-t border-slate-200/60 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 flex items-center space-x-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>Countdown (IST):</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-emerald-700">
                    {countdown.formatted}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
