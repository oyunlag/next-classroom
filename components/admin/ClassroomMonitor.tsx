"use client";
import AdminDialog from "./AdminDialog";
import AdminSelect from "./AdminSelect";
import { Input } from "@/components/ui/input";

import { useEffect, useState, type ReactNode } from "react";
import {
  CircleHelp,
  Code2,
  Download,
  Hash,
  KeyRound,
  LifeBuoy,
  RefreshCw,
  Search,
  Target,
} from "lucide-react";
import type { ClassroomOverview } from "@/lib/admin/classroom-types";
import type { Group } from "@/lib/admin/types";
import {
  attendance,
  schoolDay,
  schoolTimeZone,
  type Attendance,
} from "@/lib/student/classroom";
import { type Course } from "@/lib/student/identity";
import { adminRequest, courseLabels, courseOptions, downloadCsv } from "./api";
import StudentCredentials from "./StudentCredentials";
import StudentSupportDialog from "./StudentSupportDialog";

const attendanceLabels: Record<Attendance, string> = {
  participated: "Оролцсон",
  entered: "Зөвхөн нэвтэрсэн",
  saved: "Зөвхөн ажил хадгалсан",
  unrecorded: "Бүртгэлгүй",
};
const filters = [
  ["all", "Бүгд"],
  ["participated", attendanceLabels.participated],
  ["entered", attendanceLabels.entered],
  ["saved", attendanceLabels.saved],
  ["unrecorded", attendanceLabels.unrecorded],
  ["support", "Дэмжлэг шаардлагатай"],
] as const;
type ScopeFilter = (typeof filters)[number][0];
type MonitorDialog =
  | { kind: "target" }
  | { kind: "attendance" }
  | { kind: "support"; studentId: string }
  | { kind: "reset"; studentId: string; studentName: string };
type MonitorStudent = ClassroomOverview["students"][number] & {
  completed: number;
  state: Attendance;
  missing: number;
};

const timeFormat = new Intl.DateTimeFormat("mn-MN", {
  timeZone: schoolTimeZone,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const time = (value: string | undefined) =>
  value ? timeFormat.format(new Date(value)) : "—";

function TargetDialog({
  groupId,
  course,
  target,
  max,
  onSaved,
  onClose,
}: {
  groupId: string;
  course: Course;
  target: number;
  max: number;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [count, setCount] = useState(String(target || ""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <AdminDialog
      title="Ангийн ахицын зорилт"
      onClose={onClose}
      dismissible={!busy}
    >
      <form
        className="admin-form admin-classroom-target-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || Number(count) === target) return;
          setBusy(true);
          setError("");
          try {
            await adminRequest("/api/admin/classroom", {
              method: "POST",
              body: JSON.stringify({
                action: "target",
                groupId,
                course,
                completed: Number(count),
              }),
            });
            onSaved();
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Зорилтыг хадгалж чадсангүй.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="admin-form-field">
          Бодох дасгалын тоо
          <input
            type="number"
            min={0}
            max={max}
            step={1}
            value={count}
            onChange={(event) => setCount(event.target.value)}
            placeholder="Зорилтгүй"
            disabled={busy}
          />
        </label>
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        <div className="admin-form-actions">
          <button
            type="button"
            className="admin-secondary"
            onClick={onClose}
            disabled={busy}
          >
            Цуцлах
          </button>
          <button
            type="submit"
            className="admin-primary"
            disabled={busy || Number(count) === target}
          >
            {busy ? "Хадгалж байна…" : "Хадгалах"}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

function ClassroomStudentRow({
  row,
  exerciseCount,
  showGap,
  onOpen,
  onDialog,
}: {
  row: MonitorStudent;
  exerciseCount: number;
  showGap: boolean;
  onOpen: () => void;
  onDialog: (dialog: MonitorDialog) => void;
}) {
  const name = row.name || row.id;
  const { enteredAt, work } = row.activity;
  const attendanceDetail = [
    enteredAt && `Нэвтэрсэн ${time(enteredAt)}`,
    work && `Хадгалсан ${time(work.savedAt)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const progressDetail = [
    row.missing > 0 && `Зорилтод ${row.missing} дасгал дутуу`,
    work &&
      work.completed !== row.completed &&
      `Тухайн өдөр ${work.completed} бодсон`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <tr>
      <th scope="row" className="admin-classroom-student">
        <button
          type="button"
          className="admin-classroom-student-name"
          onClick={onOpen}
          disabled={!row.canViewWork}
        >
          <strong>{name}</strong>
          {row.name && <small>{row.id}</small>}
        </button>
      </th>
      <td
        className="admin-classroom-attendance"
        title={attendanceDetail || undefined}
      >
        <span className="admin-attendance" data-state={row.state}>
          {attendanceLabels[row.state]}
        </span>
        {attendanceDetail && (
          <span className="admin-sr-only"> · {attendanceDetail}</span>
        )}
      </td>
      <td
        className="admin-classroom-progress"
        title={progressDetail || undefined}
      >
        <strong>{row.canViewWork ? row.completed : "—"}</strong>
        <small> / {exerciseCount}</small>
        {row.canViewWork && exerciseCount > 0 && (
          <div className="admin-classroom-progress-track" aria-hidden="true">
            <span
              style={{
                width: `${Math.min(1, row.completed / exerciseCount) * 100}%`,
              }}
            />
          </div>
        )}
        {showGap && row.missing > 0 && (
          <small className="admin-classroom-gap">{row.missing} дутуу</small>
        )}
        {progressDetail && (
          <span className="admin-sr-only"> · {progressDetail}</span>
        )}
      </td>
      <td className="admin-classroom-support">
        <button
          type="button"
          className="admin-icon admin-classroom-row-action"
          aria-label={`Дэмжлэг · ${name}`}
          title="Дэмжлэг"
          onClick={() => onDialog({ kind: "support", studentId: row.id })}
          disabled={!row.canViewWork}
        >
          <LifeBuoy size={16} aria-hidden="true" />
        </button>
      </td>
      <td className="admin-classroom-password">
        <button
          type="button"
          className="admin-secondary admin-classroom-row-action admin-classroom-reset"
          aria-label={`Нууц үг дахин тохируулах · ${name}`}
          title="Нууц үг дахин тохируулах"
          onClick={() =>
            onDialog({
              kind: "reset",
              studentId: row.id,
              studentName: row.name,
            })
          }
          disabled={!row.canViewWork}
        >
          <KeyRound size={16} aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
}

export default function ClassroomMonitor({
  groups,
  group,
  onGroup,
  onOpen,
  loading,
  tabs,
}: {
  groups: Group[];
  group: string;
  onGroup: (id: string) => void;
  onOpen: (id: string, course: Course) => void;
  loading: boolean;
  tabs: ReactNode;
}) {
  const groupId = groups.some((item) => item.id === group)
    ? group
    : groups[0]?.id;
  const [course, setCourse] = useState<Course>("python");
  const [day, setDay] = useState(() => schoolDay(new Date()));
  const [selectedFilter, setFilter] = useState<ScopeFilter>("all");
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [dialog, setDialog] = useState<MonitorDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const [resource, setResource] = useState<{
    key: string;
    data?: ClassroomOverview;
    error?: string;
  }>();
  const scope =
    groupId && day
      ? new URLSearchParams({ groupId, day, course }).toString()
      : "";
  const result = resource?.key === scope ? resource : undefined;
  const data = result?.data;
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    const request = () => {
      void adminRequest<ClassroomOverview>(`/api/admin/classroom?${scope}`, {
        signal: controller.signal,
      })
        .then((next) => {
          if (!controller.signal.aborted)
            setResource({ key: scope, data: next });
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            const message =
              error instanceof Error
                ? error.message
                : "Мэдээллийг ачаалж чадсангүй.";
            setResource((previous) => ({
              key: scope,
              data: previous?.key === scope ? previous.data : undefined,
              error: message,
            }));
          }
        });
    };
    request();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") request();
    }, 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [scope, revision]);

  const target = data?.target ?? 0;
  const filter =
    selectedFilter === "support" && !target ? "all" : selectedFilter;
  const rows: MonitorStudent[] = (data?.students ?? []).map((student) => {
    const completed = student.summary?.completed ?? 0;
    return {
      ...student,
      completed,
      state: attendance(student.activity),
      missing: student.canViewWork ? Math.max(0, target - completed) : 0,
    };
  });
  const counts = {
    all: rows.length,
    participated: 0,
    entered: 0,
    saved: 0,
    unrecorded: 0,
    support: 0,
  };
  for (const row of rows) {
    counts[row.state]++;
    if (row.missing) counts.support++;
  }
  const search = query.trim().normalize("NFKC").toLocaleLowerCase("mn");
  const visible = rows.filter(
    (row) =>
      (filter === "all" ||
        (filter === "support" ? row.missing > 0 : filter === row.state)) &&
      `${row.id} ${row.name}`
        .normalize("NFKC")
        .toLocaleLowerCase("mn")
        .includes(search),
  );
  if (filter === "support") visible.sort((a, b) => b.missing - a.missing);
  const supportStudent =
    dialog?.kind === "support"
      ? rows.find((row) => row.id === dialog.studentId)
      : undefined;
  function exportReport() {
    downloadCsv(
      [
        [
          "Огноо",
          "Анги",
          "Хичээл",
          "Сурагчийн ID",
          "Нэр",
          "Оролцоо",
          "Нэвтэрсэн цаг",
          "Ажил хадгалсан цаг",
          "Тухайн өдрийн эцсийн бодсон дасгал",
          "Одоогийн бодсон дасгал",
          "Одоогийн зорилт",
          "Зорилтод дутуу",
        ],
        ...visible.map((row) => [
          day,
          groups.find((item) => item.id === groupId)?.name ?? "",
          courseLabels[course],
          row.id,
          row.name,
          attendanceLabels[row.state],
          time(row.activity.enteredAt),
          time(row.activity.work?.savedAt),
          row.activity.work?.completed ?? "",
          row.canViewWork ? row.completed : "",
          target || "",
          target && row.canViewWork ? row.missing : "",
        ]),
      ],
      `kodlab-classroom-${day}.csv`,
    );
  }

  return (
    <>
      <header className="admin-title-row admin-classroom-title">
        <h1>Миний сурагчид</h1>
        <div className="admin-classroom-report-actions">
          <button
            type="button"
            className="admin-secondary"
            disabled={!scope}
            onClick={refresh}
            aria-label="Хичээлийн бүртгэл шинэчлэх"
            title="Шинэчлэх"
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="admin-secondary"
            disabled={!visible.length}
            onClick={exportReport}
            aria-label="CSV татах"
            title="CSV татах"
          >
            <Download size={16} aria-hidden="true" /> <span>CSV татах</span>
          </button>
        </div>
      </header>
      {tabs}
      <section
        className="admin-classroom-monitor"
        aria-label="Анги, хичээлийн оролцоо ба ахиц"
      >
        {groupId ? (
          <>
            <div className="admin-classroom-toolbar">
              <div className="admin-classroom-scope">
                <AdminSelect
                  label="Анги"
                  value={groupId}
                  icon={<Hash size={16} />}
                  options={groups.map(({ id, name }) => ({
                    value: id,
                    label: name,
                  }))}
                  onValueChange={(value) => {
                    onGroup(value);
                    setFilter("all");
                  }}
                />
                <AdminSelect
                  label="Хичээл"
                  value={course}
                  icon={<Code2 size={16} />}
                  options={courseOptions}
                  onValueChange={(value) => {
                    setCourse(value);
                    setFilter("all");
                  }}
                />
                <input
                  className="admin-date-input"
                  type="date"
                  aria-label="Огноо"
                  value={day}
                  max={schoolDay(new Date())}
                  onChange={(event) => setDay(event.target.value)}
                />
                {data && (
                  <button
                    type="button"
                    className="admin-secondary admin-classroom-target"
                    aria-label={
                      target
                        ? `Ангийн зорилт · ${target} дасгал`
                        : "Ангийн зорилт тохируулах"
                    }
                    onClick={() => setDialog({ kind: "target" })}
                  >
                    <Target size={16} aria-hidden="true" /> Зорилт{" "}
                    <strong>{target ? `${target} дасгал` : "—"}</strong>
                  </button>
                )}
              </div>
              {data && (
                <div
                  className="admin-classroom-filters"
                  role="group"
                  aria-label="Оролцоо, ахицаар шүүх"
                >
                  {filters.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      data-filter={value}
                      aria-pressed={filter === value}
                      disabled={value === "support" && !target}
                      onClick={() => setFilter(value)}
                    >
                      {label}{" "}
                      <strong>
                        {value === "support" && !target ? "—" : counts[value]}
                      </strong>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {result?.error && (
              <p className="admin-monitor-error" role="alert">
                {result.error}
              </p>
            )}
            {!result && (
              <p className="admin-classroom-empty" role="status">
                {day
                  ? "Хичээлийн бүртгэл ачаалж байна…"
                  : "Огноогоо сонгоно уу."}
              </p>
            )}
            {data && (
              <section
                className="admin-classroom-roster"
                aria-label="Сурагчдын жагсаалт"
              >
                <div className="admin-classroom-search">
                  <label className="admin-search">
                    <Search size={16} aria-hidden="true" />
                    <span className="admin-sr-only">Нэр, ID-аар хайх</span>
                    <Input
                      className="admin-search-input"
                      type="search"
                      placeholder="Нэр эсвэл ID"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </label>
                </div>
                {visible.length > 0 ? (
                  <table
                    className="admin-classroom-table"
                    role="table"
                    aria-label="Сурагчдын оролцоо, ахиц"
                  >
                    <thead>
                      <tr>
                        <th scope="col">Сурагч</th>
                        <th scope="col">
                          <span className="admin-classroom-attendance-heading">
                            Оролцоо
                            <button
                              type="button"
                              className="admin-icon admin-classroom-attendance-help"
                              aria-label="Оролцоог хэрхэн тооцдог вэ?"
                              onClick={() => setDialog({ kind: "attendance" })}
                            >
                              <CircleHelp size={14} aria-hidden="true" />
                            </button>
                          </span>
                        </th>
                        <th scope="col">Ахиц</th>
                        <th scope="col" className="admin-classroom-support">
                          Дэмжлэг
                        </th>
                        <th scope="col" className="admin-classroom-password">
                          Нууц үг
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((row) => (
                        <ClassroomStudentRow
                          key={row.id}
                          row={row}
                          exerciseCount={data.exerciseCount}
                          showGap={filter === "support"}
                          onOpen={() => onOpen(row.id, course)}
                          onDialog={setDialog}
                        />
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="admin-classroom-empty" role="status">
                    {rows.length
                      ? "Шүүлтэд тохирох сурагч алга."
                      : "Энэ ангид сурагч оноогоогүй байна."}
                  </p>
                )}
              </section>
            )}
          </>
        ) : (
          <p className="admin-classroom-empty" role="status">
            {loading
              ? "Ангиудыг ачаалж байна…"
              : "Хянах анги алга. Ангийн цэснээс анги нэмнэ үү."}
          </p>
        )}
        {dialog?.kind === "target" && groupId && data && (
          <TargetDialog
            groupId={groupId}
            course={course}
            target={target}
            max={data.exerciseCount}
            onClose={closeDialog}
            onSaved={() => {
              closeDialog();
              refresh();
            }}
          />
        )}
        {dialog?.kind === "attendance" && (
          <AdminDialog
            title="Оролцоог хэрхэн тооцдог вэ?"
            onClose={closeDialog}
          >
            <div className="admin-form">
              <p>
                Тухайн өдөр хичээлд нэвтэрч, ажлаа хадгалсан сурагчийг оролцсонд
                тооцно.
              </p>
              <p className="admin-muted">
                Өдрийг Улаанбаатарын цагаар тооцно. Бүртгэлгүй төлөв нь тухайн
                өдрийн цахим оролцооны мэдээлэл байхгүйг илэрхийлнэ.
              </p>
            </div>
          </AdminDialog>
        )}
        {supportStudent && (
          <StudentSupportDialog
            key={`${supportStudent.id}:${course}`}
            student={supportStudent}
            course={course}
            onClose={closeDialog}
            onOpenWork={() => {
              closeDialog();
              onOpen(supportStudent.id, course);
            }}
          />
        )}
        {dialog?.kind === "reset" && (
          <StudentCredentials
            key={dialog.studentId}
            studentId={dialog.studentId}
            dialog={{ studentName: dialog.studentName, onClose: closeDialog }}
          />
        )}
      </section>
    </>
  );
}
