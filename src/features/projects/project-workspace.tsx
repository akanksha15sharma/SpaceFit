import { ProjectTransferControls } from '@/features/transfer/project-transfer-controls';
import { Link } from 'react-router-dom';
import { assertPlan } from '@/lib/floor-plan';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Copy,
  Plus,
  Trash2,
  Pencil,
  FolderOpen,
  ArrowRight,
  RefreshCw,
  Check,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  duplicateProject,
  formatLength,
  fromMeters,
  makeProject,
  makeRoom,
  templates,
  toMeters,
  validName,
  type Project,
  type Room,
  type RoomKind,
  type Unit,
} from './model';
import { revise, useProjectStore } from './project-store';
import './projects.css';
interface RoomFormProps {
  project?: Project;
  room?: Room;
  busy: boolean;
  onSave: (name: string, unit: Unit, room: Room) => Promise<boolean>;
  onCancel: () => void;
}
function RoomForm({ project, room, busy, onSave, onCancel }: RoomFormProps) {
  const [projectName, setProjectName] = useState('My first space');
  const [name, setName] = useState(room?.name ?? 'Living room');
  const [kind, setKind] = useState<RoomKind>(room?.kind ?? 'living');
  const [unit, setUnit] = useState<Unit>(project?.unit ?? 'm');
  const [width, setWidth] = useState(
    String(fromMeters(room?.widthM ?? 5.4, unit)),
  );
  const [length, setLength] = useState(
    String(fromMeters(room?.lengthM ?? 4.2, unit)),
  );
  const [error, setError] = useState('');
  const chooseTemplate = (value: RoomKind) => {
    setKind(value);
    setName(templates[value].label);
    setWidth(
      String(Number(fromMeters(templates[value].widthM, unit).toFixed(6))),
    );
    setLength(
      String(Number(fromMeters(templates[value].lengthM, unit).toFixed(6))),
    );
  };
  const changeUnit = (next: Unit) => {
    if (width.trim() && Number.isFinite(Number(width)))
      setWidth(
        String(
          Number(fromMeters(toMeters(Number(width), unit), next).toFixed(6)),
        ),
      );
    if (length.trim() && Number.isFinite(Number(length)))
      setLength(
        String(
          Number(fromMeters(toMeters(Number(length), unit), next).toFixed(6)),
        ),
      );
    setUnit(next);
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      if (!project && !validName(projectName))
        throw new Error('Enter a project name between 1 and 80 characters.');
      const nextRoom = makeRoom(
        name,
        kind,
        Number(width),
        Number(length),
        unit,
      );
      if (room) {
        nextRoom.id = room.id;
        if (room.heightM !== undefined) nextRoom.heightM = room.heightM;
        if (room.layout) {
          assertPlan(nextRoom, room.layout);
          nextRoom.layout = room.layout;
        }
      }
      await onSave(projectName, unit, nextRoom);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Please check the room details.',
      );
    }
  }
  return (
    <section className="project-form-panel" aria-labelledby="room-form-title">
      <div className="project-panel-heading">
        <div>
          <span className="eyebrow">START WITH THE ESSENTIALS</span>
          <h2 id="room-form-title">
            {room ? 'Edit room' : project ? 'Add a room' : 'Create a project'}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close room form"
          disabled={busy}
          onClick={onCancel}
        >
          <X />
        </Button>
      </div>
      <form onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          {!project && (
            <label>
              Project name
              <input
                required
                maxLength={80}
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
              />
            </label>
          )}
          <div className="project-form-grid">
            <label>
              Room template
              <select
                value={kind}
                onChange={(event) =>
                  chooseTemplate(event.target.value as RoomKind)
                }
              >
                {Object.entries(templates).map(([key, value]) => (
                  <option value={key} key={key}>
                    {value.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Measurement units
              <select
                value={unit}
                onChange={(event) => changeUnit(event.target.value as Unit)}
              >
                <option value="m">Metres (m)</option>
                <option value="ft">Feet (ft)</option>
              </select>
            </label>
          </div>
          <label>
            Room name
            <input
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="project-form-grid">
            <label>
              Width ({unit})
              <input
                type="number"
                required
                step="any"
                min="0.01"
                value={width}
                onChange={(event) => setWidth(event.target.value)}
                aria-describedby="dimension-help"
              />
            </label>
            <label>
              Length ({unit})
              <input
                type="number"
                required
                step="any"
                min="0.01"
                value={length}
                onChange={(event) => setLength(event.target.value)}
                aria-describedby="dimension-help"
              />
            </label>
          </div>
          <p id="dimension-help" className="project-muted">
            Rectangular rooms · 0.5–100 m per side. Switching units converts the
            values. Saving applies the selected unit to this project.
          </p>
          {error && (
            <p role="alert" className="project-error">
              {error}
            </p>
          )}
          <div className="project-actions">
            <Button type="submit">
              <Check />
              {busy
                ? 'Saving…'
                : room
                  ? 'Save room'
                  : project
                    ? 'Add room'
                    : 'Create project'}
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
function RenameForm({
  project,
  busy,
  onSave,
}: {
  project: Project;
  busy: boolean;
  onSave: (name: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.name);
  const [error, setError] = useState('');
  if (!editing)
    return (
      <div className="project-title">
        <h2>{project.name}</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Rename project"
          disabled={busy}
          onClick={() => {
            setName(project.name);
            setEditing(true);
          }}
        >
          <Pencil />
        </Button>
      </div>
    );
  return (
    <form
      className="rename-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!validName(name)) {
          setError('Enter 1–80 characters.');
          return;
        }
        void onSave(name.trim()).then((saved) => {
          if (saved) setEditing(false);
        });
      }}
    >
      <label>
        Project name
        <input
          autoFocus
          required
          maxLength={80}
          value={name}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <Button type="submit" disabled={busy}>
        Save name
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={busy}
        onClick={() => setEditing(false)}
      >
        Cancel
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function ProjectWorkspace() {
  const { projects, status, busy, error, load, save, remove } =
    useProjectStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<'new' | 'add' | Room | null>(null);
  const [confirmation, setConfirmation] = useState<{
    project: Project;
    room: Room | null;
  } | null>(null);
  const selected =
    projects.find((project) => project.id === selectedId) ?? projects[0];
  useEffect(() => {
    void load();
  }, [load]);
  const disabled = busy || status !== 'ready';
  async function saveRoom(name: string, unit: Unit, room: Room) {
    if (form === 'add' && selected && selected.rooms.length >= 100)
      throw new Error(
        'A project supports up to 100 rooms. Create another project for additional rooms.',
      );
    const next =
      form === 'new'
        ? makeProject(name, unit, room)
        : selected
          ? revise(selected, {
              unit,
              rooms:
                typeof form === 'object' && form !== null
                  ? selected.rooms.map((item) =>
                      item.id === room.id ? room : item,
                    )
                  : [...selected.rooms, room],
            })
          : null;
    if (!next) return false;
    const saved = await save(next, form === 'new' ? null : selected!.revision);
    if (saved) {
      setSelectedId(next.id);
      setForm(null);
    }
    return saved;
  }
  async function confirmDelete() {
    if (!confirmation) return;
    const { project, room } = confirmation;
    const success = room
      ? await save(
          revise(project, {
            rooms: project.rooms.filter((item) => item.id !== room.id),
          }),
          project.revision,
        )
      : await remove(project);
    if (success) {
      setConfirmation(null);
      setForm(null);
    }
  }
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="eyebrow">YOUR PERSONAL CANVAS</div>
          <h1>My spaces</h1>
          <p>Real dimensions. Thoughtful beginnings. Saved on this device.</p>
        </div>
        <Button
          disabled={disabled}
          onClick={() => {
            setForm('new');
            setConfirmation(null);
          }}
        >
          <Plus />
          New project
        </Button>
      </section>
      <div className="project-storage-bar">
        <span>
          <span className="online-dot" />{' '}
          {status === 'loading' || status === 'idle'
            ? 'Opening local workspace…'
            : busy
              ? 'Saving to this browser…'
              : status === 'error'
                ? 'Storage needs attention'
                : `${projects.length} ${projects.length === 1 ? 'project' : 'projects'} · IndexedDB storage`}
        </span>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy || status === 'loading'}
          onClick={() => {
            setForm(null);
            setConfirmation(null);
            void load();
          }}
        >
          <RefreshCw />
          Reload saved projects
        </Button>
      </div>
      <ProjectTransferControls
        project={selected}
        disabled={disabled}
        onImport={async (project) => {
          const saved = await save(project, null);
          if (saved) {
            setSelectedId(project.id);
            setForm(null);
            setConfirmation(null);
          }
          return saved;
        }}
      />
      {error && (
        <div role="alert" className="project-error">
          {error}
        </div>
      )}
      {status === 'ready' && projects.length === 0 && form !== 'new' && (
        <section className="empty-state">
          <div className="empty-icon">
            <FolderOpen size={30} />
          </div>
          <h2>Your story starts here.</h2>
          <p>
            There are no saved spaces yet. Start with a room template or enter
            your own dimensions.
          </p>
          <Button onClick={() => setForm('new')}>
            Create your first project
            <ArrowRight />
          </Button>
        </section>
      )}
      {form === 'new' && (
        <RoomForm
          key="new"
          busy={busy}
          onSave={saveRoom}
          onCancel={() => setForm(null)}
        />
      )}
      <div className="project-workspace-grid">
        {projects.length > 0 && (
          <nav className="project-list" aria-label="Saved projects">
            {projects.map((project) => (
              <button
                key={project.id}
                disabled={disabled}
                type="button"
                aria-current={selected?.id === project.id ? 'true' : undefined}
                onClick={() => {
                  setSelectedId(project.id);
                  setForm(null);
                  setConfirmation(null);
                }}
              >
                <span className="project-list-icon">
                  <FolderOpen size={20} />
                </span>
                <strong>{project.name}</strong>
                <span>
                  {project.rooms.length}{' '}
                  {project.rooms.length === 1 ? 'room' : 'rooms'} ·{' '}
                  {project.unit === 'm' ? 'Metric' : 'Imperial'}
                </span>
              </button>
            ))}
          </nav>
        )}
        {selected && (
          <section className="project-detail" aria-label="Selected project">
            <div className="project-panel-heading">
              <div>
                <RenameForm
                  key={selected.id}
                  project={selected}
                  busy={disabled}
                  onSave={(name) =>
                    save(revise(selected, { name }), selected.revision)
                  }
                />
                <p className="project-muted">
                  Updated {new Date(selected.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="project-actions">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  onClick={() => {
                    const copy = duplicateProject(selected);
                    void save(copy, null).then((saved) => {
                      if (saved) {
                        setForm(null);
                        setSelectedId(copy.id);
                      }
                    });
                  }}
                >
                  <Copy />
                  Duplicate
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={disabled}
                  aria-label="Delete project"
                  onClick={() =>
                    setConfirmation({ project: selected, room: null })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
            <div className="project-detail-toolbar">
              <label>
                Display units{' '}
                <select
                  value={selected.unit}
                  disabled={disabled}
                  onChange={(event) => {
                    setForm(null);
                    void save(
                      revise(selected, { unit: event.target.value as Unit }),
                      selected.revision,
                    );
                  }}
                >
                  <option value="m">Metres</option>
                  <option value="ft">Feet</option>
                </select>
              </label>
              <Button
                size="sm"
                variant="outline"
                disabled={disabled || selected.rooms.length >= 100}
                title={
                  selected.rooms.length >= 100
                    ? '100-room limit reached. Create another project for more rooms.'
                    : undefined
                }
                onClick={() => {
                  setForm('add');
                  setConfirmation(null);
                }}
              >
                <Plus />
                Add room
              </Button>
            </div>
            {confirmation?.project.id === selected.id && (
              <div
                className="delete-confirmation"
                role="group"
                aria-label="Confirm deletion"
              >
                <strong>
                  Delete{' '}
                  {confirmation.room
                    ? `“${confirmation.room.name}”`
                    : `“${selected.name}” and all its rooms`}
                  ?
                </strong>
                <p>
                  This permanently removes the saved{' '}
                  {confirmation.room ? 'room' : 'project'} from this browser.
                </p>
                <div className="project-actions">
                  <Button
                    disabled={disabled}
                    onClick={() => void confirmDelete()}
                  >
                    Delete permanently
                  </Button>
                  <Button
                    variant="outline"
                    disabled={disabled}
                    onClick={() => setConfirmation(null)}
                  >
                    Keep it
                  </Button>
                </div>
              </div>
            )}
            {form && form !== 'new' && (
              <RoomForm
                key={`${selected.id}-${typeof form === 'object' ? form.id : 'add'}`}
                project={selected}
                {...(typeof form === 'object' ? { room: form } : {})}
                busy={disabled}
                onSave={saveRoom}
                onCancel={() => setForm(null)}
              />
            )}
            <div className="saved-room-grid">
              {selected.rooms.map((room) => (
                <article className="saved-room" key={room.id}>
                  <div className="saved-room-plan">
                    <svg
                      viewBox={`0 0 ${room.widthM + 0.2} ${room.lengthM + 0.2}`}
                      role="img"
                      aria-label={`${room.name} rectangular floor plan`}
                    >
                      <rect
                        x="0.1"
                        y="0.1"
                        width={room.widthM}
                        height={room.lengthM}
                        fill="#e6dfcf"
                        stroke="#a6b496"
                        strokeWidth="4"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  </div>
                  <div className="saved-room-heading">
                    <h3>{room.name}</h3>
                    <span>{templates[room.kind].label}</span>
                  </div>
                  <p>
                    {formatLength(room.widthM, selected.unit)} ×{' '}
                    {formatLength(room.lengthM, selected.unit)}
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="open-plan-button"
                  >
                    <Link to={`/projects/${selected.id}/rooms/${room.id}/edit`}>
                      Open floor plan
                      <ArrowRight />
                    </Link>
                  </Button>
                  <div className="saved-room-bottom">
                    <span>
                      {(
                        (room.widthM * room.lengthM) /
                        (selected.unit === 'ft' ? 0.09290304 : 1)
                      ).toFixed(2)}{' '}
                      {selected.unit === 'ft' ? 'ft²' : 'm²'}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={disabled}
                      aria-label={`Edit ${room.name}`}
                      onClick={() => {
                        setForm(room);
                        setConfirmation(null);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={disabled}
                      aria-label={`Delete ${room.name}`}
                      onClick={() =>
                        setConfirmation({ project: selected, room })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {selected.rooms.length === 0 && (
              <p className="project-muted">
                This project has no rooms. Add a room to begin.
              </p>
            )}
          </section>
        )}
      </div>
      <p className="project-muted project-storage-note">
        Projects stay in this browser and origin. Clearing site data removes
        them. There is no cloud sync. Rectangular room outlines are scaled to
        their proportions.
      </p>
    </>
  );
}
