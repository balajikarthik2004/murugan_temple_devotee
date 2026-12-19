
export function BannerVel() {
  return <svg className="cta-vel" aria-hidden="true" viewBox="0 0 52 160" fill="none">
    <path d="M24 58h4v96l-2 5-2-5Z" fill="#c49242" />
    <path d="M26 2C23 20 6 33 6 45c0 9 8 15 20 19 12-4 20-10 20-19C46 33 29 20 26 2Z" fill="#e5b85f" stroke="#ffe0a0" />
    <path d="M26 7c1 19 16 30 16 39 0 7-8 13-16 16Z" fill="#b97b32" />
    <path d="M26 13v47" stroke="#ffebba" strokeWidth="1.5" />
    <path d="M17 44q9 3 18 0m-17 4q8 3 16 0m-14 4q6 2 12 0" stroke="#fff0cc" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="26" cy="48" r="2" fill="#9b3232" />
    <path d="M18 64h16l-4 5h-8Z" fill="#e3b45f" />
    <path d="M20 64h12m-10 6h8m-7 4h6" stroke="#ffe0a0" strokeWidth="2" strokeLinecap="round" />
  </svg>
}

export function TempleMark() {
  return <svg aria-hidden="true" viewBox="0 0 88 44" fill="currentColor">
    <path d="m1 39 10-4 7-7 6 1 9-11 6-2 5-9 4 5 5 2 9 12 7 1 6 6 12 5-15-2-9-5-6-1-9-14-5-3-4 7-6 2-9 11-8 1-4 4Z"/>
    <path d="m13 41 16-8 5-1-8 8Zm42-12 9 8 10 4-15-2ZM34 40l5-3 1-13 4-4 4 4 1 13 5 3Z"/>
    <path d="M44 1v9m-3-6h6" stroke="currentColor" strokeWidth="2"/>
  </svg>
}

/** The vel — Murugan's spear, the emblem of this temple. */
export function Vel({ className }: { className?: string }) {
  return <svg className={className} aria-hidden="true" viewBox="0 0 24 64" fill="currentColor">
    <path d="M12 2c-3.4 6.6-6.2 10.8-6.2 15.1a6.2 6.2 0 0 0 12.4 0C18.2 12.8 15.4 8.6 12 2Z"/>
    <path d="M11 24.5h2V62h-2z"/>
    <path d="M5.4 24h13.2l-1.9 3.4H7.3z"/>
  </svg>
}

/**
 * A gold rule with a vel at its centre — the divider under every section title.
 * The ends fade out with a CSS mask, so no gradient ids are duplicated when
 * several of these appear on the same page.
 */
export function Flourish({ className }: { className?: string }) {
  return <svg
    className={'flourish' + (className ? ' ' + className : '')}
    aria-hidden="true"
    viewBox="0 0 240 26"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
  >
    <path d="M6 16h78M156 16h78" strokeWidth="1.1" />
    <path d="M86 16c4.5 0 6.5-4.5 11-4.5S102 16 102 16M154 16c-4.5 0-6.5-4.5-11-4.5S138 16 138 16" strokeWidth="1.1" />
    <circle cx="104.5" cy="16" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="135.5" cy="16" r="1.6" fill="currentColor" stroke="none" />
    <g fill="currentColor" stroke="none">
      <path d="M120 2.5c-2.6 5-4.7 8.1-4.7 11.3a4.7 4.7 0 0 0 9.4 0c0-3.2-2.1-6.3-4.7-11.3Z" />
      <path d="M119.2 19h1.6v5.5h-1.6zM115 18.4h10l-1.4 2.4h-7.2z" />
    </g>
  </svg>
}

/** A row of lamps — used as a quiet band between sections. */
export function LampRow({ count = 5 }: { count?: number }) {
  return <span className="lamp-row" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <svg key={index} viewBox="0 0 28 26" fill="none">
      <path d="M14 2c1.1 4.2 4 6.4 4 9.4a4 4 0 0 1-8 0C10 8.4 12.9 6.2 14 2Z" fill="currentColor" />
      <path d="M3 16h22c-1.6 5.4-6 8-11 8s-9.4-2.6-11-8Z" fill="currentColor" opacity=".55" />
    </svg>)}
  </span>
}

/** The crest above a section title: a rule, a trident and a rule. */
export function Crest({ className }: { className?: string }) {
  return <svg className={'crest' + (className ? ' ' + className : '')} aria-hidden="true" viewBox="0 0 260 40" fill="none">
    <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      <path d="M4 26h76M180 26h76" />
    </g>
    <g fill="currentColor">
      <circle cx="88" cy="26" r="2.4" />
      <circle cx="172" cy="26" r="2.4" />
      {/* trident: three prongs on a shaft */}
      <path d="M130 2c-2.1 3.9-3.8 6.5-3.8 9a3.8 3.8 0 0 0 7.6 0c0-2.5-1.7-5.1-3.8-9Z" />
      <path d="M117.5 7.5c-.9 0-1.5.7-1.5 1.6 0 3.6 1.9 7.2 5.4 9.6l2.1-2.6c-2.6-1.9-4.1-4.4-4.4-7.1-.1-.9-.7-1.5-1.6-1.5ZM142.5 7.5c.9 0 1.5.7 1.5 1.6 0 3.6-1.9 7.2-5.4 9.6l-2.1-2.6c2.6-1.9 4.1-4.4 4.4-7.1.1-.9.7-1.5 1.6-1.5Z" />
      <path d="M118.4 17.6h23.2l-2 3.4h-19.2zM128.7 22h2.6v16h-2.6z" />
    </g>
  </svg>
}

/** The gold swell along the foot of the darshan photograph. */
export function GoldWave() {
  return <svg className="gold-wave" viewBox="0 0 400 54" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 34c66 20 148 20 218 5s132-16 182 3v12H0Z" fill="#e2ae3b" />
    <path d="M0 24c66 20 148 20 218 5s132-16 182 3" fill="none" stroke="#f8e2a8" strokeWidth="4" strokeLinecap="round" />
  </svg>
}

/** A gold line-art gopuram skyline, used as a watermark under the photograph. */
export function TempleSkyline({ className }: { className?: string }) {
  const tower = (x: number, scale: number, key: string) => <g key={key} transform={`translate(${x} ${96 - 96 * scale}) scale(${scale})`}>
    <path d="M2 96V70h5V55h5V42h5V31h5V22h6V15h27v7h6v9h5v11h5v13h5v15h5v26" />
    <path d="M40.5 15V7M34 10.5h13M40.5 7a3 3 0 1 1 0-.1" />
    <path d="M12 70h57M17 55h47M22 42h37" />
  </g>
  return <svg className={className} viewBox="0 0 300 96" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    {tower(6, 0.82, 'a')}
    {tower(104, 1, 'b')}
    {tower(212, 0.78, 'c')}
    <path d="M0 95h300" strokeWidth="1.2" />
  </svg>
}

export function PeacockVel({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 320" fill="none" aria-hidden="true">
      {/* Subtle mandala halo */}
      <g opacity="0.22" stroke="#d5a84b" strokeWidth="1">
        <circle cx="105" cy="72" r="56" strokeDasharray="3 4" />
        <circle cx="105" cy="72" r="44" />
        <circle cx="105" cy="72" r="32" strokeDasharray="2 3" />
      </g>
      {/* Golden Vel */}
      <defs>
        <linearGradient id="velGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbe39d" />
          <stop offset="50%" stopColor="#d99f2b" />
          <stop offset="100%" stopColor="#9c6a12" />
        </linearGradient>
        <linearGradient id="peacockBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f78b8" />
          <stop offset="100%" stopColor="#0a4a7a" />
        </linearGradient>
        <linearGradient id="peacockTail" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c8b68" />
          <stop offset="100%" stopColor="#0e5b44" />
        </linearGradient>
      </defs>
      <rect x="102" y="88" width="6" height="214" rx="3" fill="url(#velGold)" />
      <ellipse cx="105" cy="303" rx="6" ry="4" fill="#b77e1d" />
      <path d="M105 16C98 38 78 55 78 72c0 13 11 22 27 26 16-4 27-13 27-26 0-17-20-34-27-56Z" fill="url(#velGold)" stroke="#fff0bd" strokeWidth="1.5" />
      <path d="M105 26v66" stroke="#fff3c9" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M90 88h30l-5 7h-20z" fill="#c78d22" />
      {/* Peacock silhouette perched beside Vel */}
      <path d="M110 170c22 6 38 28 38 58 0 34-18 62-44 76 6-18 2-40-10-58-10-16-4-44 16-76Z" fill="url(#peacockTail)" />
      <path d="M114 148c18 14 26 38 20 64-5 20-20 34-34 42 4-16 0-34-8-48-8-14-4-38 22-58Z" fill="#17946e" opacity="0.85" />
      {/* Feather eyes */}
      <g>
        <circle cx="128" cy="212" r="7" fill="#e6b645" />
        <circle cx="128" cy="212" r="4" fill="#0d4f8b" />
        <circle cx="115" cy="242" r="7.5" fill="#e6b645" />
        <circle cx="115" cy="242" r="4.2" fill="#0d4f8b" />
        <circle cx="134" cy="256" r="6.5" fill="#e6b645" />
        <circle cx="134" cy="256" r="3.6" fill="#0d4f8b" />
        <circle cx="96" cy="270" r="6.5" fill="#e6b645" />
        <circle cx="96" cy="270" r="3.6" fill="#0d4f8b" />
      </g>
      {/* Peacock neck & head */}
      <path d="M112 158c-2-18 4-36 16-46 8-6 18-3 18 5 0 6-6 10-12 12-6 2-8 12-6 24 2 10-14 16-16 5Z" fill="url(#peacockBody)" />
      <path d="M144 114l8 2-7 4z" fill="#e6b645" />
      <circle cx="140" cy="113" r="1.8" fill="#ffffff" />
      {/* Crest */}
      <path d="M134 106l-3-8m6 7l1-9m4 10l4-7" stroke="#0f78b8" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="131" cy="98" r="1.8" fill="#e6b645" />
      <circle cx="138" cy="96" r="1.8" fill="#e6b645" />
      <circle cx="146" cy="99" r="1.8" fill="#e6b645" />
    </svg>
  )
}

/** A small gold spray for the corners of the darshan panel. */
export function CornerSpray({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <path d="M4 38c22-4 38 6 46 22M4 38c0 14 8 24 20 28M50 60c10 20 6 36-4 48" />
    <path d="M18 24c14 2 24 10 28 22M46 46c-14 2-24-6-28-22" fill="currentColor" fillOpacity=".12" />
    <path d="M62 16c10 10 12 22 8 34M70 50c-12-4-18-14-16-28" fill="currentColor" fillOpacity=".12" />
    <circle cx="52" cy="62" r="2.6" fill="currentColor" stroke="none" />
  </svg>
}

/**
 * Slot artwork from the pre-2027 catalogue. Nothing renders it since the
 * booking flow became the three darshans, but the drawings are kept here
 * rather than thrown away, so the ids are typed locally now.
 */
type SlotId = 'brahma' | 'morning' | 'abhishekam' | 'evening'

export function DarshanArt({ id }: { id: SlotId }) {
  return <svg viewBox="0 0 64 80" aria-hidden="true" className="darshan-art">
    <defs><linearGradient id={id}><stop stopColor="#985016"/><stop offset=".28" stopColor="#e9a322"/><stop offset=".48" stopColor="#ffefac"/><stop offset=".7" stopColor="#ebad24"/><stop offset="1" stopColor="#995117"/></linearGradient></defs>
    <g fill={`url(#${id})`} stroke="#a65d13" strokeWidth=".9">
      {id === 'brahma' ? <>
        <path d="M30 41h4v37h-4zM32 3c-4 12-19 22-19 34a19 19 0 0 0 38 0C51 25 36 15 32 3Z"/><path d="M32 8v42" fill="none"/><path d="M26 53h12l-3 5h-6z"/>
        <path d="M22 33h20m-20 4h20m-20 4h20" stroke="#fff6d6" strokeWidth="2.6"/><circle cx="32" cy="37" r="3.2" fill="#c41e26"/>
      </> : id === 'abhishekam' ? <>
        <path d="m19 36 10-7 4 2 14-15c6-8 15-3 12 3-2 5-11 6-15 6L31 36l-9 3Z"/>
        <path d="M19 43q0-5 2-8 2 5 0 8" fill="#eac477"/>
        <path d="M7 65h47l-3 5H10Zm6-1 2-13q1-7 10-7h10q10 0 12 8l2 12Z" fill="#c2b8a7" stroke="#867869"/><path d="M20 60v-8m5 10V49" stroke="#fff5dc" strokeWidth="3"/>
      </> : <>
        {id === 'morning' ? <path d="M32 6c1 13 12 21 6 32q-4 7-10 0C21 30 32 17 32 6Z"/> : <><path d="M30 20h4l4 25H26Z"/><circle cx="32" cy="14" r="4"/><path d="M12 44q-3-6 2-12-1 6 2 10m31 2q-3-6 2-12-1 6 2 10"/></>}
        <path d="M5 44q27 4 54-1-6 14-23 14h-8Q12 55 5 44ZM29 56h6l2 9 9 4q-13 5-28 0l9-4Z"/>
      </>}
    </g>
  </svg>
}
