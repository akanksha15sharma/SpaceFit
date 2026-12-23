import type { FurnitureKind } from '@/lib/furniture';
export function FurnitureThumbnail({
  kind,
  color,
}: {
  kind: FurnitureKind;
  color: string;
}) {
  return (
    <svg
      viewBox="0 0 100 65"
      aria-hidden="true"
      className="furniture-thumbnail"
    >
      <g fill={color} stroke="#65745b" strokeWidth="1.5">
        {kind === 'plant' ? (
          <>
            <circle cx="50" cy="32" r="20" />
            <ellipse cx="50" cy="31" rx="7" ry="20" />
            <ellipse cx="50" cy="31" rx="20" ry="7" />
          </>
        ) : kind === 'bed' ? (
          <>
            <rect x="27" y="5" width="46" height="55" rx="3" />
            <rect x="27" y="5" width="46" height="8" fill="#b4aa91" />
            <rect x="32" y="16" width="16" height="10" rx="2" fill="#f4f0e6" />
            <rect x="52" y="16" width="16" height="10" rx="2" fill="#f4f0e6" />
            <path d="M28 31H72" />
          </>
        ) : kind === 'sofa' || kind === 'armchair' ? (
          <>
            <rect
              x={kind === 'sofa' ? 12 : 29}
              y="17"
              width={kind === 'sofa' ? 76 : 42}
              height="34"
              rx="7"
            />
            <rect
              x={kind === 'sofa' ? 12 : 29}
              y="11"
              width={kind === 'sofa' ? 76 : 42}
              height="10"
              rx="4"
            />
            <path
              d={
                kind === 'sofa'
                  ? 'M19 22V47M81 22V47M39 22V47M61 22V47'
                  : 'M36 22V47M64 22V47'
              }
            />
          </>
        ) : kind === 'chair' ? (
          <>
            <rect x="35" y="17" width="30" height="30" rx="6" />
            <path d="M32 13Q50 5 68 13V22H32Z" />
          </>
        ) : kind === 'rug' ? (
          <>
            <rect x="17" y="9" width="66" height="46" rx="2" />
            <rect
              x="24"
              y="16"
              width="52"
              height="32"
              fill="none"
              strokeDasharray="3 3"
            />
          </>
        ) : (
          <>
            <rect
              x="16"
              y="17"
              width="68"
              height="31"
              rx={kind === 'table' ? 8 : 2}
            />
            {kind === 'storage' ? (
              <path d="M39 18V47M61 18V47M31 30V36M47 30V36M69 30V36" />
            ) : kind === 'desk' ? (
              <>
                <rect x="42" y="21" width="22" height="12" fill="#e8eae0" />
                <path d="M30 41H66" />
              </>
            ) : (
              <path d="M23 21H77" />
            )}
          </>
        )}
      </g>
    </svg>
  );
}
