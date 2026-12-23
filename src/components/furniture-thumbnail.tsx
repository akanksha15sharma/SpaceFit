import { useId } from 'react';
import type { FurnitureKind } from '@/lib/furniture';
/** Locally rendered product illustrations; no remote furniture assets or document mutations. */
export function FurnitureThumbnail({
  kind,
  color,
}: {
  kind: FurnitureKind;
  color: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      viewBox="0 0 240 160"
      aria-hidden="true"
      className="furniture-thumbnail"
    >
      <defs>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffffff" stopOpacity=".22" />
          <stop offset="1" stopColor="#172e24" stopOpacity=".25" />
        </linearGradient>
        <pattern
          id={`${id}-fabric`}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 0h4M0 0v4"
            stroke="#ffffff"
            strokeOpacity=".1"
            strokeWidth=".5"
          />
        </pattern>
      </defs>
      <ellipse
        cx="121"
        cy="134"
        rx={kind === 'plant' ? 37 : 84}
        ry="11"
        fill="#203c2d"
        opacity=".09"
      />
      <g stroke="#354436" strokeOpacity=".18" strokeLinejoin="round">
        {kind === 'sofa' || kind === 'armchair' ? (
          <g
            transform={kind === 'armchair' ? 'translate(40 0) scale(.7 1)' : ''}
          >
            <path
              d="M46 118v16h8v-13M178 117v16h8v-17"
              stroke="#68594a"
              strokeWidth="4"
            />
            <path
              d="M40 57q0-13 13-15l124-7q15 0 17 16v49L43 112Z"
              fill={color}
            />
            <path
              d="M40 57q0-13 13-15l124-7q15 0 17 16v49L43 112Z"
              fill={`url(#${id}-shade)`}
            />
            <rect x="48" y="49" width="62" height="43" rx="9" fill={color} />
            <rect x="112" y="46" width="69" height="43" rx="9" fill={color} />
            <path d="m42 89 136-8 20 22-145 13Z" fill={color} />
            <path d="m53 116 145-13v19l-144 7Z" fill={color} />
            <path d="m53 116 145-13v19l-144 7Z" fill="#213e2c" opacity=".14" />
            <path d="M34 82q0-9 9-8l13 5q6 2 6 9v35l-25-5Z" fill={color} />
            <path d="M180 75q0-8 8-8l13 6q6 2 6 10v36l-25 2Z" fill={color} />
            <path d="m70 87 47-3 6 23-51 3Z" fill="#f4eddd" />
            <path d="m142 59 26 1 3 26-28-1Z" fill="#e4dac7" />
            <path
              d="m40 57 137-9v43l-136 12Z"
              fill={`url(#${id}-fabric)`}
              stroke="none"
            />
          </g>
        ) : kind === 'bed' ? (
          <>
            <path d="m53 57 108-15 28 75-119 21Z" fill="#806e56" />
            <path d="m50 31 109-15 5 61L54 87Z" fill={color} />
            <path d="m57 59 102-15 29 66-114 20Z" fill="#f7f2e9" />
            <path d="m68 60 40-6 7 21-41 7Z" fill="#ffffff" />
            <path d="m117 53 36-5 9 21-39 7Z" fill="#ffffff" />
            <path d="m70 85 102-17 15 41-111 21Z" fill={color} />
            <path d="m70 85 102-17 15 41-111 21Z" fill={`url(#${id}-shade)`} />
            <path d="m74 96 101-17" stroke="#ffffff" strokeOpacity=".4" />
            <path
              d="m77 130 2 9m102-26 2 10"
              stroke="#68594a"
              strokeWidth="5"
            />
          </>
        ) : kind === 'plant' ? (
          <>
            <path d="m96 100 47-3-9 35h-29Z" fill="#c5b197" />
            <path
              d="M120 106V45m0 43-24-29m25 14 27-23m-28 50-27-12"
              fill="none"
              stroke="#55754d"
              strokeWidth="3"
            />
            <ellipse
              cx="106"
              cy="58"
              rx="12"
              ry="26"
              transform="rotate(-40 106 58)"
              fill="#718b60"
            />
            <ellipse
              cx="139"
              cy="53"
              rx="12"
              ry="27"
              transform="rotate(41 139 53)"
              fill="#8aa276"
            />
            <ellipse cx="120" cy="36" rx="11" ry="25" fill="#68865b" />
            <ellipse
              cx="96"
              cy="86"
              rx="10"
              ry="21"
              transform="rotate(-55 96 86)"
              fill="#95aa81"
            />
            <ellipse
              cx="142"
              cy="88"
              rx="10"
              ry="24"
              transform="rotate(53 142 88)"
              fill="#6e8b5e"
            />
          </>
        ) : kind === 'chair' ? (
          <>
            <path
              d="m91 94-8 39m58-43 16 39m-47-25 4 32"
              stroke="#5e554a"
              strokeWidth="5"
            />
            <path
              d="M90 37q-1-17 17-17h28q20 0 19 19l-5 43-59 6Z"
              fill={color}
            />
            <path d="m86 82 59-8 20 24-63 12-21-12Z" fill={color} />
            <path
              d="m86 82 59-8 20 24-63 12-21-12Z"
              fill={`url(#${id}-shade)`}
            />
            <path d="m98 31 45-1-3 35-41 6Z" fill={`url(#${id}-fabric)`} />
          </>
        ) : kind === 'storage' ? (
          <>
            <path d="m68 32 98-10 19 14v94l-100 8-17-14Z" fill={color} />
            <path d="m68 32 17 15v91l-17-14Z" fill="#26392b" opacity=".16" />
            <path d="m85 47 100-11v94l-100 8Z" fill={`url(#${id}-shade)`} />
            <path d="m135 42 0 92M91 77l87-8m-87 37 87-8" fill="none" />
            <path d="m129 59 0 11m13-13v11" stroke="#6f624d" strokeWidth="3" />
            <path d="m92 136 0 5m85-14v5" stroke="#655640" strokeWidth="5" />
          </>
        ) : kind === 'rug' ? (
          <>
            <path d="m36 99 123-57 49 51-125 55Z" fill={color} />
            <path
              d="m50 99 107-48 36 39-108 47Z"
              fill="none"
              stroke="#8f8068"
              strokeWidth="2"
            />
            <path
              d="m62 99 94-41 26 29-95 42Z"
              fill="none"
              stroke="#ffffff"
              strokeOpacity=".6"
              strokeWidth="2"
            />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <path
                key={i}
                d={`m${40 + i * 7} ${105 + i * 7} -8 4`}
                stroke="#a99a80"
                strokeWidth="2"
              />
            ))}
          </>
        ) : (
          <>
            <path
              d="m63 80-6 49m123-47 10 47M111 100l-1 35"
              stroke="#71604d"
              strokeWidth="6"
            />
            <path d="m42 66 113-32 51 38-118 37Z" fill={color} />
            <path d="m42 66 113-32 51 38-118 37Z" fill={`url(#${id}-shade)`} />
            <path d="m42 66 46 43 118-37v8l-119 37-45-42Z" fill={color} />
            {kind === 'desk' ? (
              <>
                <path d="m100 27 51-8 0 41-51 9Z" fill="#586657" />
                <path d="m105 31 41-6v28l-41 8Z" fill="#c8d8cb" />
                <path
                  d="m126 66 1 13 15 1-28 7"
                  fill="none"
                  stroke="#756b5d"
                  strokeWidth="3"
                />
                <path d="m69 72 15-4 15 10-18 6Z" fill="#eee9dc" />
              </>
            ) : (
              <>
                <ellipse cx="123" cy="65" rx="21" ry="10" fill="#eee8d8" />
                <path d="m120 60 3-21 7 1 3 22" fill="#a3ad8b" />
              </>
            )}
          </>
        )}
      </g>
    </svg>
  );
}
