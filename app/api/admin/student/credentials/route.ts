import { InputError, requireStudent } from "@/lib/admin/data";
import { adminError, adminJson, requireAdmin } from "@/lib/admin/http";
import { studentExamActive } from "@/lib/exam/access";
import { readJsonObject, sameOrigin } from "@/lib/http/request";
import { classroomDatabase } from "@/lib/student/database";
import { normalizeStudentId } from "@/lib/student/identity";

export const runtime = "nodejs";

async function credentials() {
  return (await classroomDatabase()).collection<{
    _id: string;
    passwordGeneration?: string;
  }>("student_credentials");
}

function studentId(value: unknown) {
  try {
    return normalizeStudentId(value);
  } catch {
    throw new InputError("Сурагчийн ID-гаа шалгана уу.");
  }
}

export async function GET(request: Request) {
  try {
    const teacher = await requireAdmin(request);
    const id = studentId(new URL(request.url).searchParams.get("studentId"));
    await requireStudent(id, teacher.id);
    const record = await (await credentials()).findOne(
      { _id: id },
      { projection: { passwordGeneration: 1 } },
    );
    const version = record?.passwordGeneration ?? null;
    return adminJson({ configured: version !== null, version });
  } catch (error) {
    return adminError(error);
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request))
    return adminJson({ error: "Хандах эрхгүй байна." }, 403);
  try {
    const teacher = await requireAdmin(request);
    const body = await readJsonObject(request, 1024);
    const id = studentId(body.studentId);
    await requireStudent(id, teacher.id);
    const version = body.version;
    if (typeof version !== "string" || !version || version.length > 64)
      throw new InputError("Нэвтрэх тохиргоог дахин нээнэ үү.");
    if (await studentExamActive(id))
      return adminJson(
        {
          code: "exam_active",
          error: "Шалгалт идэвхтэй байна. Шалгалтын хуудсандаа үргэлжлүүлнэ үү.",
        },
        423,
      );
    const result = await (await credentials()).updateOne(
      { _id: id, passwordGeneration: version },
      { $unset: { passwordHash: "", passwordGeneration: "", setup: "" } },
    );
    if (result.modifiedCount !== 1)
      return adminJson(
        { error: "Нууц үг солигдсон байна. Тохиргоог дахин нээнэ үү." },
        409,
      );
    return adminJson({ configured: false, version: null });
  } catch (error) {
    return adminError(error);
  }
}
