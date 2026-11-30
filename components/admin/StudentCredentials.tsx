"use client";

import { useEffect, useId, useState } from "react";
import AdminDialog from "./AdminDialog";
import { adminRequest } from "./api";
import styles from "./student-credentials.module.css";

type CredentialStatus = { configured: boolean; version: string | null };
type CredentialState =
  | { kind: "checking" }
  | { kind: "configured"; version: string }
  | { kind: "unconfigured" }
  | { kind: "resetting" }
  | { kind: "reset" }
  | { kind: "error"; message: string };

const endpoint = "/api/admin/student/credentials";
const fallback = "Холболтоо шалгаад дахин оролдоно уу.";
const resetLabel = "Нууц үг дахин тохируулах";

export default function StudentCredentials({
  studentId,
  dialog,
}: {
  studentId: string;
  dialog?: { studentName: string; onClose: () => void };
}) {
  const [state, setState] = useState<CredentialState>({ kind: "checking" });
  const [confirming, setConfirming] = useState(false);
  const [revision, setRevision] = useState(0);
  const descriptionId = useId();

  useEffect(() => {
    const controller = new AbortController();
    void adminRequest<CredentialStatus>(
      `${endpoint}?${new URLSearchParams({ studentId })}`,
      { signal: controller.signal },
    )
      .then((current) => {
        if (controller.signal.aborted) return;
        setState(
          current.configured && current.version
            ? { kind: "configured", version: current.version }
            : { kind: "unconfigured" },
        );
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setState({
            kind: "error",
            message: reason instanceof Error ? reason.message : fallback,
          });
      });
    return () => controller.abort();
  }, [studentId, revision]);

  async function reset() {
    if (state.kind !== "configured") return;
    const { version } = state;
    setState({ kind: "resetting" });
    try {
      await adminRequest<CredentialStatus>(endpoint, {
        method: "DELETE",
        body: JSON.stringify({ studentId, version }),
      });
      setState({ kind: "reset" });
      setConfirming(false);
    } catch (reason) {
      setState({
        kind: "error",
        message: reason instanceof Error ? reason.message : fallback,
      });
    }
  }

  const resetting = state.kind === "resetting";
  const showConfirmation =
    (state.kind === "configured" || resetting) &&
    (dialog !== undefined || confirming);

  function cancel() {
    if (resetting) return;
    if (dialog) dialog.onClose();
    else setConfirming(false);
  }

  const content = (
    <>
      <div
        className={styles.description}
        id={dialog ? descriptionId : undefined}
      >
        {dialog && (
          <p className={styles.student}>
            <strong>{dialog.studentName || studentId}</strong>
            {dialog.studentName && <span>{studentId}</span>}
          </p>
        )}
        {state.kind === "checking" && <p role="status">Шалгаж байна…</p>}
        {state.kind === "reset" && (
          <p className={styles.success} role="status">
            Нууц үгийг дахин тохирууллаа.
          </p>
        )}
        {(state.kind === "unconfigured" || state.kind === "reset") && (
          <p>Сурагч ID-гаа оруулаад шинэ нууц үг үүсгэнэ.</p>
        )}
        {showConfirmation && (
          <p>
            Сурагчийн нэвтрэлт дуусна. Дараагийн удаа ID-гаа оруулж шинэ нууц үг
            үүсгэнэ.
          </p>
        )}
        {state.kind === "error" && (
          <p className={styles.error} role="alert">
            {state.message}
          </p>
        )}
      </div>
      {state.kind === "configured" && !showConfirmation && (
        <>
          <p role="status">Нууц үгээ тохируулсан.</p>
          <button
            type="button"
            className="admin-secondary"
            onClick={() => setConfirming(true)}
          >
            {resetLabel}
          </button>
        </>
      )}
      {(dialog || showConfirmation || state.kind === "error") && (
        <div className={styles.actions}>
          {(dialog || showConfirmation) && (
            <button
              type="button"
              className="admin-secondary"
              data-dialog-initial-focus={dialog ? "" : undefined}
              disabled={resetting}
              onClick={cancel}
            >
              {showConfirmation || state.kind === "checking"
                ? "Цуцлах"
                : "Хаах"}
            </button>
          )}
          {showConfirmation && (
            <button
              type="button"
              className="admin-primary"
              disabled={resetting}
              onClick={() => void reset()}
            >
              {resetting ? "Тохируулж байна…" : "Дахин тохируулах"}
            </button>
          )}
          {state.kind === "error" && (
            <button
              type="button"
              className="admin-secondary"
              onClick={() => {
                setState({ kind: "checking" });
                setRevision((value) => value + 1);
              }}
            >
              Дахин шалгах
            </button>
          )}
        </div>
      )}
    </>
  );

  if (!dialog) return <div className={styles.credentials}>{content}</div>;
  return (
    <AdminDialog
      title={
        state.kind === "unconfigured"
          ? "Нууц үг үүсгээгүй"
          : state.kind === "reset"
            ? "Нууц үг"
            : `${resetLabel} уу?`
      }
      describedBy={descriptionId}
      onClose={cancel}
      dismissible={!resetting}
    >
      <div className={styles.resetDialog}>{content}</div>
    </AdminDialog>
  );
}
