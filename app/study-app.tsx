"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ArrowLeft,
  AudioLines,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  ChevronLeft,
  ClipboardList,
  FileAudio,
  FileText,
  FileVideo,
  GraduationCap,
  Bone,
  Home,
  LockKeyhole,
  MessageSquare,
  Paperclip,
  PlayCircle,
  Plus,
  ShieldCheck,
  Upload,
  UserRound,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Toaster, toast } from "sonner";
import {
  readQuiz,
  hasAccess,
  type QuizQuestion,
  type QuizDraft,
} from "@/lib/study-rules";
import { switchLanguage } from "./language";
import { PdfViewer } from "./pdf-viewer";

type AccessKey = "classes" | "recordings" | "homeworks" | "quizzes" | "anatomy";
type Access = Record<AccessKey, boolean>;
type SessionUser = {
  id: number;
  studentId: string;
  displayName: string;
  role: string;
  status: string;
  access: Access;
};
type ContentKind = "class" | "video" | "audio" | "homework" | "quiz";
type ChatAttachment = {
  name: string;
  type: string;
  size: number;
  url: string;
  file: File;
};
type ChatMessage = { role: "user" | "assistant"; text: string };
type ContentItem = {
  id: number;
  kind: ContentKind;
  title: string;
  description: string;
  externalUrl: string | null;
  fileKey?: string | null;
  fileUrl?: string | null;
  quizJson?: string | null;
  dueAt?: string | null;
  createdAt?: string;
};
type NoteItem = {
  id: number;
  title: string;
  body: string;
  authorName: string;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  fileUrl?: string | null;
  createdAt?: string;
};
type AdminUser = {
  id: number;
  studentId: string;
  displayName: string;
  role: string;
  status: string;
  access: Access;
  createdAt?: string;
};

// Build stable localized components from one shared implementation.
export function createStudyApp(language: "en" | "ar") {
  const t = <T extends string, U extends string>(english: T, arabic: U) =>
    language === "ar" ? arabic : english;
  const accessKeys: AccessKey[] = [
    "classes",
    "recordings",
    "homeworks",
    "quizzes",
    "anatomy",
  ];
  const accessLabels: Record<AccessKey, string> = {
    classes: t("Slides", "مواد التعلم"),
    recordings: t("Recordings", "التسجيلات"),
    homeworks: t("Homework", "الواجبات"),
    quizzes: t("Quizzes", "الاختبارات"),
    anatomy: t("3D Anatomy", "التشريح ثلاثي الأبعاد"),
  };
  const emptyAccess: Access = {
    classes: false,
    recordings: false,
    homeworks: false,
    quizzes: false,
    anatomy: false,
  };
  const sampleContent: ContentItem[] = [
    {
      id: -1,
      kind: "class",
      title: t("Free slide: The cardiac cycle", "شريحة مجانية: الدورة القلبية"),
      description: t(
        "The phases of the cardiac cycle, heart valves, and blood flow.",
        "مراحل الدورة القلبية وصمامات القلب وتدفق الدم.",
      ),
      externalUrl: null,
      fileUrl: "/demo-cardiac-cycle.pdf",
    },

    {
      id: -6,
      kind: "homework",
      title: t(
        "Demo homework: The cardiac cycle",
        "واجب تجريبي: الدورة القلبية",
      ),
      description: t(
        "Write a short explanation of the cardiac cycle phases and share it with the group.",
        "اكتب شرحاً مختصراً لمراحل الدورة القلبية ثم شاركه مع المجموعة.",
      ),
      externalUrl: null,
      dueAt: t("End of week", "نهاية الأسبوع"),
    },
    {
      id: -7,
      kind: "quiz",
      title: t(
        "Demo quiz: Cardiac physiology",
        "اختبار تجريبي: فسيولوجيا القلب",
      ),
      description: t(
        "Three practice questions with explanations to test the student experience.",
        "ثلاثة أسئلة تدريبية مع تفسير الإجابة لاختبار تجربة الطالب.",
      ),
      externalUrl: null,
    },
  ];
  const kindLabels: Record<ContentKind, string> = {
    class: t("Slide", "مادة تعلم"),
    video: t("Video", "فيديو"),
    audio: t("Audio", "صوت"),
    homework: t("Homework", "واجب"),
    quiz: t("Quiz", "اختبار"),
  };
  const kindIcons: Record<ContentKind, typeof BookOpen> = {
    class: BookOpen,
    video: FileVideo,
    audio: FileAudio,
    homework: ClipboardList,
    quiz: Brain,
  };
  const navItems: Array<{
    id: string;
    label: string;
    icon: typeof Home;
    access?: AccessKey;
    admin?: boolean;
  }> = [
    { id: "home", label: t("Home", "الرئيسية"), icon: Home },
    {
      id: "classes",
      label: t("Slides", "مواد التعلم"),
      icon: BookOpen,
      access: "classes",
    },
    {
      id: "recordings",
      label: t("Recordings", "التسجيلات"),
      icon: PlayCircle,
      access: "recordings",
    },
    {
      id: "homeworks",
      label: t("Homework", "الواجبات"),
      icon: ClipboardList,
      access: "homeworks",
    },
    {
      id: "quizzes",
      label: t("Quizzes", "الاختبارات"),
      icon: Brain,
      access: "quizzes",
    },
    {
      id: "anatomy",
      label: t("3D Anatomy", "التشريح ثلاثي الأبعاد"),
      icon: Bone,
      access: "anatomy",
    },
    { id: "notes", label: t("My notes", "ملاحظاتي"), icon: MessageSquare },
    {
      id: "admin",
      label: t("Admin", "الإدارة"),
      icon: ShieldCheck,
      admin: true,
    },
  ];
  const defaultQuizQuestions: QuizQuestion[] = [
    {
      question: t(
        "What is the name of the heart contraction phase?",
        "ما اسم مرحلة انقباض القلب؟",
      ),
      options: [
        t("Systole — contraction", "Systole — الانقباض"),
        t("Diastole — relaxation", "Diastole — الانبساط"),
        t("Relaxation", "Relaxation — الارتخاء"),
      ],
      correct: 0,
      explanation: t(
        "Systole is the heart contraction phase; diastole is the relaxation and filling phase.",
        "الانقباض (Systole) هو مرحلة تقلص القلب، بينما الانبساط هو مرحلة الارتخاء والامتلاء.",
      ),
    },
    {
      question: t(
        "Which structure normally starts the heart's electrical impulse?",
        "ما البنية التي تبدأ النبضة الكهربائية الطبيعية للقلب؟",
      ),
      options: [
        t("Atrioventricular node (AV)", "العقدة الأذينية البطينية (AV)"),
        t("Sinoatrial node (SA)", "العقدة الجيبية الأذينية (SA)"),
        t("Aorta", "الشريان الأبهر"),
      ],
      correct: 1,
      explanation: t(
        "The sinoatrial node usually starts the impulse that coordinates the heartbeat.",
        "العقدة الجيبية الأذينية تبدأ عادةً النبضة التي تنسق انقباض القلب.",
      ),
    },
    {
      question: t(
        "How is cardiac output calculated?",
        "كيف يُحسب النتاج القلبي؟",
      ),
      options: [
        t("Heart rate + stroke volume", "معدل النبض + حجم الضربة"),
        t("Heart rate ÷ stroke volume", "معدل النبض ÷ حجم الضربة"),
        t("Heart rate × stroke volume", "معدل النبض × حجم الضربة"),
      ],
      correct: 2,
      explanation: t(
        "Cardiac output = heart rate × the volume of blood pumped per beat.",
        "النتاج القلبي = عدد الضربات في الدقيقة × حجم الدم في الضربة الواحدة.",
      ),
    },
  ];
  function blankQuizQuestion(type: QuizDraft["type"]): QuizQuestion {
    return {
      question: "",
      options:
        type === "tf" ? [t("True", "صح"), t("False", "خطأ")] : ["", "", ""],
      correct: 0,
      explanation: "",
    };
  }
  function parseQuiz(item: ContentItem | null): QuizDraft {
    if (
      (!item?.quizJson && item?.id === -7) ||
      (!item?.quizJson && item?.id === -1)
    )
      return { type: "mcq", questions: defaultQuizQuestions };
    return readQuiz(item?.quizJson, [t("True", "صح"), t("False", "خطأ")]);
  }
  function isAccessKey(value: string): value is AccessKey {
    return accessKeys.includes(value as AccessKey);
  }
  function formatNoteDate(value?: string) {
    if (!value) return t("Now", "الآن");
    const date = new Date(
      value.replace(" ", "T") +
        (/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? "" : "Z"),
    );
    return Number.isNaN(date.getTime())
      ? t("Now", "الآن")
      : new Intl.DateTimeFormat(t("en-US", "ar"), {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(date);
  }

  function StudyApp() {
    const [view, setView] = useState("home");
    const [session, setSession] = useState<SessionUser | null>(null);
    const [authState, setAuthState] = useState<
      "loading" | "ready" | "signed-out"
    >("loading");
    const [authMode, setAuthMode] = useState<"login" | "signup">("login");
    const [authForm, setAuthForm] = useState({
      studentId: "",
      password: "",
      displayName: "",
    });
    const [authBusy, setAuthBusy] = useState(false);
    const [authError, setAuthError] = useState("");
    const [demoEnabled, setDemoEnabled] = useState(false);
    const [content, setContent] = useState<ContentItem[]>([]);
    const [notes, setNotes] = useState<NoteItem[]>([]);
    const [noteForm, setNoteForm] = useState({
      title: "",
      body: "",
      file: null as File | null,
    });
    const [noteSubmitting, setNoteSubmitting] = useState(false);
    const noteFileInputRef = useRef<HTMLInputElement>(null);
    const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
    const [accountOpen, setAccountOpen] = useState(false);
    const [adminTab, setAdminTab] = useState<"users" | "content">("users");
    const [newUser, setNewUser] = useState({
      studentId: "",
      displayName: "",
      role: "student",
      access: { ...emptyAccess },
    });
    const [contentForm, setContentForm] = useState<{
      kind: ContentKind;
      title: string;
      description: string;
      externalUrl: string;
      dueAt: string;
      file: File | null;
    }>({
      kind: "class",
      title: "",
      description: "",
      externalUrl: "",
      dueAt: "",
      file: null,
    });
    const [quiz, setQuiz] = useState<ContentItem | null>(null);
    const [quizQuestions, setQuizQuestions] =
      useState<QuizQuestion[]>(defaultQuizQuestions);
    const [quizDraft, setQuizDraft] = useState<QuizDraft>({
      type: "mcq",
      questions: [blankQuizQuestion("mcq")],
    });
    const [quizStep, setQuizStep] = useState(0);
    const [quizChoice, setQuizChoice] = useState<number | null>(null);
    const [quizScore, setQuizScore] = useState(0);
    const [workspaceItem, setWorkspaceItem] = useState<ContentItem | null>(
      null,
    );
    const [chatSidebarOpen, setChatSidebarOpen] = useState(true);
    const [chatQuiz, setChatQuiz] = useState<QuizDraft | null>(null);
    const [chatQuizStep, setChatQuizStep] = useState(0);
    const [chatQuizChoice, setChatQuizChoice] = useState<number | null>(null);
    const [chatQuizScore, setChatQuizScore] = useState(0);
    const [chatQuestion, setChatQuestion] = useState("");
    const [chatModel, setChatModel] = useState("deepseek-flash");
    const [chatAttachment, setChatAttachment] = useState<ChatAttachment | null>(
      null,
    );
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [chatBusy, setChatBusy] = useState(false);
    const [slideText, setSlideText] = useState("");
    const mutationLock = useRef(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      let alive = true;
      fetch("/api/session")
        .then(async (response) => {
          if (!response.ok) throw new Error("signed out");
          const payload = (await response.json()) as { user: SessionUser };
          if (alive) {
            setSession(payload.user);
            setAuthState("ready");
          }
        })
        .catch(() => {
          if (alive) setAuthState("signed-out");
        });
      fetch("/api/auth/demo")
        .then((response) =>
          response.ok ? (response.json() as Promise<{ enabled?: boolean }>) : null,
        )
        .then((payload) => {
          if (alive && payload?.enabled) setDemoEnabled(true);
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []);
    useEffect(() => {
      if (!session || session.status !== "active") return;
      fetch("/api/content")
        .then(async (response) => {
          if (!response.ok) throw new Error("Request failed");
          {
            const payload = (await response.json()) as {
              content?: ContentItem[];
            };
            setContent(payload.content || []);
          }
        })
        .catch(() =>
          toast.error(
            t("Could not load group content", "تعذر تحميل محتوى المجموعة"),
          ),
        );
    }, [session]);
    useEffect(() => {
      if (!session || session.status !== "active") return;
      fetch("/api/notes")
        .then(async (response) => {
          if (!response.ok) throw new Error("Request failed");
          {
            const payload = (await response.json()) as { notes?: NoteItem[] };
            setNotes(payload.notes || []);
          }
        })
        .catch(() =>
          toast.error(t("Could not load notes", "تعذر تحميل الملاحظات")),
        );
    }, [session]);
    useEffect(() => {
      if (session?.role !== "admin" || view !== "admin") return;
      fetch("/api/admin/users")
        .then(async (response) => {
          if (!response.ok) throw new Error("Request failed");
          {
            const payload = (await response.json()) as { users?: AdminUser[] };
            setAdminUsers(payload.users || []);
          }
        })
        .catch(() =>
          toast.error(t("Could not load users", "تعذر تحميل المستخدمين")),
        );
      fetch("/api/admin/content")
        .then(async (response) => {
          if (!response.ok) throw new Error("Request failed");
          {
            const payload = (await response.json()) as {
              content?: ContentItem[];
            };
            setContent(payload.content || []);
          }
        })
        .catch(() =>
          toast.error(t("Could not load content", "تعذر تحميل المحتوى")),
        );
    }, [session, view]);

    const canAccess = (key: AccessKey) => hasAccess(session, key);
    const navigate = (next: string) => {
      const item = navItems.find((entry) => entry.id === next);
      if (item?.admin && session?.role !== "admin") {
        toast.error(t("This page is for admins only", "هذه الصفحة للمدير فقط"));
        return;
      }
      if (item?.access && !canAccess(item.access)) {
        toast.error(
          t(
            "Your admin has not granted access to this page yet",
            "لم يمنحك المدير صلاحية الوصول لهذه الصفحة بعد",
          ),
        );
        return;
      }
      setView(next);
    };
    const visibleNav = navItems.filter((item) =>
      item.admin
        ? session?.role === "admin" && session.status === "active"
        : item.access
          ? canAccess(item.access)
          : true,
    );
    const viewItems = useMemo(() => {
      const kinds: Record<string, ContentKind[]> = {
        classes: ["class"],
        recordings: ["video", "audio"],
        homeworks: ["homework"],
        quizzes: ["quiz"],
      };
      if (!kinds[view]) return [];
      const saved = content.filter((item) => kinds[view].includes(item.kind));
      const samples = sampleContent.filter((item) =>
        kinds[view].includes(item.kind),
      );
      return [...samples, ...saved];
    }, [content, view]);

    async function submitAuth(event: FormEvent) {
      event.preventDefault();
      setAuthBusy(true);
      setAuthError("");
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        authMode === "login"
          ? { studentId: authForm.studentId, password: authForm.password }
          : authForm;
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
          user?: SessionUser;
        } | null;
        if (!response.ok || !payload?.user) {
          setAuthError(
            payload?.error ||
              t(
                "Could not complete the request. Try again.",
                "تعذر إتمام العملية. حاول مرة أخرى.",
              ),
          );
          return;
        }
        setSession(payload.user);
        setAuthState("ready");
        setAuthForm({ studentId: "", password: "", displayName: "" });
        setView("home");
      } catch {
        setAuthError(
          t(
            "Could not connect to the server. Check your connection and try again.",
            "تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.",
          ),
        );
      } finally {
        setAuthBusy(false);
      }
    }

    async function startDemo() {
      setAuthBusy(true);
      setAuthError("");
      try {
        const response = await fetch("/api/auth/demo", { method: "POST" });
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
          user?: SessionUser;
        } | null;
        if (!response.ok || !payload?.user) {
          setAuthError(
            payload?.error ||
              t("Could not open the demo. Try again.", "تعذر فتح العرض التجريبي. حاول مرة أخرى."),
          );
          return;
        }
        setSession(payload.user);
        setAuthState("ready");
        setView("home");
      } catch {
        setAuthError(
          t(
            "Could not connect to the server. Check your connection and try again.",
            "تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.",
          ),
        );
      } finally {
        setAuthBusy(false);
      }
    }

    async function addUser(event: FormEvent) {
      event.preventDefault();
      if (mutationLock.current) return;
      mutationLock.current = true;
      setSaving(true);
      try {
        const response = await fetch("/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: newUser.studentId,
            displayName: newUser.displayName,
            status: "active",
            role: newUser.role,
            access: newUser.access,
          }),
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          toast.error(
            payload?.error || t("Could not add user", "تعذر إضافة المستخدم"),
          );
          return;
        }
        const payload = (await response.json()) as { user: AdminUser };
        const saved = payload.user;
        setAdminUsers((items) => [
          ...items.filter((item) => item.id !== saved.id),
          saved,
        ]);
        setNewUser({
          studentId: "",
          displayName: "",
          role: "student",
          access: { ...emptyAccess },
        });
        toast.success(
          t("User added and access set", "تمت إضافة المستخدم وتحديد صلاحياته"),
        );
      } catch {
        toast.error(
          t(
            "Could not save changes. Try again.",
            "تعذر حفظ التغييرات. حاول مرة أخرى.",
          ),
        );
      } finally {
        mutationLock.current = false;
        setSaving(false);
      }
    }
    async function updateUser(user: AdminUser, patch: Partial<AdminUser>) {
      if (mutationLock.current) return;
      mutationLock.current = true;
      setSaving(true);
      try {
        const next = { ...user, ...patch };
        const response = await fetch(`/api/admin/users/${user.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: next.studentId,
            displayName: next.displayName,
            role: next.role,
            status: next.status,
            access: next.access,
          }),
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            payload?.error || t("Could not save changes", "تعذر حفظ التغييرات"),
          );
        }
        setAdminUsers((items) =>
          items.map((item) => (item.id === user.id ? next : item)),
        );
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : t(
                "Could not save changes. Try again.",
                "تعذر حفظ التغييرات. حاول مرة أخرى.",
              ),
        );
      } finally {
        mutationLock.current = false;
        setSaving(false);
      }
    }
    async function addContent(event: FormEvent) {
      event.preventDefault();
      if (mutationLock.current) return;
      mutationLock.current = true;
      setSaving(true);
      try {
        if (!contentForm.title.trim()) return;
        if (
          contentForm.kind === "quiz" &&
          !quizDraft.questions.some((question) => question.question.trim())
        ) {
          toast.error(
            t(
              "Add at least one question to the quiz",
              "أضف سؤالاً واحداً على الأقل للاختبار",
            ),
          );
          return;
        }
        const form = new FormData();
        form.set("kind", contentForm.kind);
        form.set("title", contentForm.title);
        form.set("description", contentForm.description);
        form.set("externalUrl", contentForm.externalUrl);
        form.set("dueAt", contentForm.dueAt);
        if (contentForm.kind === "quiz")
          form.set(
            "quizJson",
            JSON.stringify({
              ...quizDraft,
              questions: quizDraft.questions.filter((question) =>
                question.question.trim(),
              ),
            }),
          );
        if (contentForm.file) form.set("file", contentForm.file);
        const response = await fetch("/api/admin/content", {
          method: "POST",
          body: form,
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          toast.error(
            payload?.error ||
              t("Could not add content", "تعذر إضافة المحتوى"),
          );
          return;
        }
        const payload = (await response.json()) as { content: ContentItem };
        const saved = {
          ...payload.content,
          fileUrl: payload.content.fileKey
            ? `/api/content/${payload.content.id}/file`
            : null,
        };
        setContent((items) => [saved, ...items]);
        setContentForm({
          kind: "class",
          title: "",
          description: "",
          externalUrl: "",
          dueAt: "",
          file: null,
        });
        setQuizDraft({ type: "mcq", questions: [blankQuizQuestion("mcq")] });
        toast.success(
          t("Content added to the group", "تمت إضافة المحتوى للمجموعة"),
        );
      } catch {
        toast.error(
          t(
            "Could not save changes. Try again.",
            "تعذر حفظ التغييرات. حاول مرة أخرى.",
          ),
        );
      } finally {
        mutationLock.current = false;
        setSaving(false);
      }
    }
    async function addNote(event: FormEvent) {
      event.preventDefault();
      if (
        noteSubmitting ||
        !noteForm.title.trim() ||
        (!noteForm.body.trim() && !noteForm.file)
      )
        return;
      setNoteSubmitting(true);
      const form = new FormData();
      form.set("title", noteForm.title);
      form.set("body", noteForm.body);
      if (noteForm.file) form.set("file", noteForm.file);
      try {
        const response = await fetch("/api/notes", {
          method: "POST",
          body: form,
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          toast.error(
            payload?.error ||
              t("Could not publish the note", "تعذر نشر الملاحظة"),
          );
          return;
        }
        const payload = (await response.json()) as { note: NoteItem };
        setNotes((items) => [payload.note, ...items]);
        setNoteForm({ title: "", body: "", file: null });
        if (noteFileInputRef.current) noteFileInputRef.current.value = "";
        toast.success(
          t("Note published to the group", "تم نشر الملاحظة للمجموعة"),
        );
      } catch {
        toast.error(
          t(
            "Could not publish the note. Try again.",
            "تعذر نشر الملاحظة. حاول مرة أخرى.",
          ),
        );
      } finally {
        setNoteSubmitting(false);
      }
    }
    function openQuiz(item: ContentItem) {
      if (!parseQuiz(item).questions.length) {
        toast.error(
          t("No questions have been added yet", "لم تتم إضافة أسئلة بعد"),
        );
        return;
      }
      setQuiz(item);
      setQuizQuestions(parseQuiz(item).questions);
      setQuizStep(0);
      setQuizChoice(null);
      setQuizScore(0);
    }
    function resetChat() {
      setChatQuiz(null);
      setChatQuizStep(0);
      setChatQuizChoice(null);
      setChatQuizScore(0);
      setChatQuestion("");
      setChatModel("deepseek-flash");
      clearChatAttachment();
      setChatMessages([
        {
          role: "assistant",
          text: t(
            "Hello! I am your slide assistant. Ask a question about the slide content.",
            "مرحباً! أنا مساعد الشريحة. اكتب سؤالك عن محتوى الشريحة مباشرة.",
          ),
        },
      ]);
    }
    function openChat(item: ContentItem) {
      setSlideText("");
      setWorkspaceItem(item);
      setChatSidebarOpen(true);
      resetChat();
    }
    async function startChatQuiz(item: ContentItem) {
      if (chatBusy) return;
      let nextQuiz = parseQuiz(item);
      if (!nextQuiz.questions.length) {
        if (!slideText.trim() || slideText.trim().match(/^Page \d+:$/)) {
          toast.error(t("Wait for the page to load. Scanned pages need a text version to generate a quiz.", "انتظر تحميل الصفحة. الصفحات المصورة تحتاج نسخة نصية لإنشاء الاختبار."));
          return;
        }
        setChatBusy(true);
        try {
          const form = new FormData();
          form.set("workspace", slideText);
          form.set("question", `Generate 3 MCQs in ${language === "ar" ? "Arabic" : "English"} from the supplied page only. Return only JSON, no markdown: {"type":"mcq","questions":[{"question":"...","options":["...","...","..."],"correct":0,"explanation":"..."}]}. correct is a zero-based index.`);
          const response = await fetch("/api/ai/chat", { method: "POST", body: form });
          const payload = await response.json() as { answer?: string };
          if (!response.ok) throw new Error();
          nextQuiz = readQuiz(String(payload.answer || "").replace(/^```(?:json)?\s*|\s*```$/g, ""), [t("True", "صح"), t("False", "خطأ")]);
          if (!nextQuiz.questions.length) throw new Error();
        } catch {
          toast.error(t("Could not generate the quiz. Please try again.", "تعذر إنشاء الاختبار. حاول مرة أخرى."));
          return;
        } finally { setChatBusy(false); }
      }
      setChatQuiz(nextQuiz);
      setChatQuizStep(0);
      setChatQuizChoice(null);
      setChatQuizScore(0);
      setChatMessages((messages) => [
        ...messages,
        {
          role: "assistant",
          text: t(
            "Choose an answer to see its explanation.",
            "اختر الإجابة لعرض التفسير.",
          ),
        },
      ]);
    }
    function answerChatQuiz(index: number) {
      if (!chatQuiz || chatQuizChoice !== null) return;
      setChatQuizChoice(index);
      if (index === chatQuiz.questions[chatQuizStep].correct)
        setChatQuizScore((score) => score + 1);
    }
    function continueChatQuiz() {
      if (!chatQuiz) return;
      setChatQuizStep((step) => step + 1);
      setChatQuizChoice(null);
    }
    function clearChatAttachment() {
      if (chatAttachment) URL.revokeObjectURL(chatAttachment.url);
      setChatAttachment(null);
    }
    function handleChatAttachment(event: ChangeEvent<HTMLInputElement>) {
      const file = event.target.files?.[0];
      event.currentTarget.value = "";
      if (!file) return;
      if (
        !file.type.startsWith("image/") &&
        !/\.(txt|md|csv|json)$/i.test(file.name)
      ) {
        toast.error(
          t("Attach an image or text file", "أرفق صورة أو ملفاً نصياً"),
        );
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        toast.error(
          t(
            "The file must be smaller than 15 MB",
            "حجم الملف يجب أن يكون أقل من 15 ميغابايت",
          ),
        );
        return;
      }
      if (chatAttachment) URL.revokeObjectURL(chatAttachment.url);
      setChatAttachment({
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        url: URL.createObjectURL(file),
        file,
      });
    }
    async function askChat(event: FormEvent) {
      event.preventDefault();
      if (chatBusy) return;
      const question = chatQuestion.trim();
      if (!question && !chatAttachment) return;
      const attachment = chatAttachment;
      const prompt =
        question ||
        t("Please analyze this attachment.", "حلّل هذا المرفق من فضلك");
      const userText = attachment
        ? t(
            `${prompt}\nAttachment: ${attachment.name}`,
            `${prompt}\nمرفق: ${attachment.name}`,
          )
        : prompt;
      const history = chatMessages.slice(-8);
      const form = new FormData();
      form.set("question", question);
      form.set("history", JSON.stringify(history));
      form.set(
        "workspace",
        JSON.stringify({
          title: workspaceItem?.title || "",
          description: workspaceItem?.description || "",
          currentPageText: slideText,
        }),
      );
      if (attachment) form.set("attachment", attachment.file, attachment.name);
      setChatMessages((messages) => [
        ...messages,
        { role: "user", text: userText },
      ]);
      setChatQuestion("");
      setChatAttachment(null);
      if (attachment) URL.revokeObjectURL(attachment.url);
      setChatBusy(true);
      try {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          body: form,
        });
        const payload = (await response.json().catch(() => null)) as {
          answer?: string;
          error?: string;
          model?: string;
        } | null;
        if (!response.ok || !payload?.answer) {
          setChatMessages((messages) => [
            ...messages,
            {
              role: "assistant",
              text:
                payload?.error ||
                t(
                  "The assistant could not answer.",
                  "تعذر الحصول على إجابة من المساعد.",
                ),
            },
          ]);
          return;
        }
        if (payload.model) setChatModel(payload.model);
        setChatMessages((messages) => [
          ...messages,
          { role: "assistant", text: payload.answer! },
        ]);
      } catch {
        setChatMessages((messages) => [
          ...messages,
          {
            role: "assistant",
            text: t(
              "Could not connect to the AI service. Try again.",
              "تعذر الاتصال بخدمة الذكاء الاصطناعي. حاول مرة أخرى.",
            ),
          },
        ]);
      } finally {
        setChatBusy(false);
      }
    }

    if (authState === "loading")
      return (
        <main className="auth-loading">
          <Activity size={32} />
          <p>{t("Opening Medar...", "جارٍ فتح مساحة مَدار...")}</p>
        </main>
      );
    if (authState === "signed-out")
      return (
        <AuthView
          mode={authMode}
          setMode={(mode) => {
            setAuthMode(mode);
            setAuthError("");
          }}
          form={authForm}
          setForm={setAuthForm}
          onSubmit={submitAuth}
          busy={authBusy}
          error={authError}
          onDemo={demoEnabled ? startDemo : undefined}
        />
      );

    return (
      <SidebarProvider
        className={language === "ar" ? "language-ar" : "language-en"}
        style={{ "--sidebar-width": "210px" } as React.CSSProperties}
      >
        <Toaster position="bottom-left" richColors dir={t("ltr", "rtl")} />
        <Sidebar side={t("left", "right")} className="med-sidebar">
          <SidebarHeader className="brand">
            <span className="brand-icon">
              <Activity size={24} />
            </span>
            <div>
              <strong>{t("Medar", "مَدار")}</strong>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu className="nav-menu">
              {visibleNav.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    isActive={view === item.id}
                    onClick={() => navigate(item.id)}
                    className="nav-button"
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter className="side-footer">
            <button className="profile" onClick={() => setAccountOpen(true)}>
              <span className="avatar">
                <UserRound size={17} />
              </span>
              <span>
                <b>{session?.displayName || t("My account", "حسابي")}</b>
                <small>
                  {session?.role === "admin"
                    ? t("Group admin", "مدير المجموعة")
                    : t("Student", "طالب")}
                </small>
              </span>
              <ChevronLeft size={16} />
            </button>
          </SidebarFooter>
        </Sidebar>
        <div className="app-shell">
          <header className="topbar">
            <div className="breadcrumb">
              <SidebarTrigger className="mobile-menu" />
              <span>{t("Medar", "مَدار")}</span>
              <ChevronLeft size={14} />
              <b>
                {navItems.find((item) => item.id === view)?.label ||
                  t("Study space", "مساحة الدراسة")}
              </b>
            </div>
            <div className="top-actions">
              <button
                type="button"
                className="language-switch"
                onClick={() => switchLanguage(t("ar", "en"))}
              >
                {t("العربية", "English")}
              </button>
              <span className="status-chip">
                <span />
                {session?.status === "active"
                  ? t("Active account", "حساب نشط")
                  : t("Awaiting approval", "بانتظار الموافقة")}
              </span>
              <button
                className="account-button"
                onClick={() => setAccountOpen(true)}
              >
                <UserRound size={16} />
                {t("My account", "حسابي")}
              </button>
            </div>
          </header>
          <main className="content">
            {session?.status !== "active" && (
              <div className="access-banner">
                <LockKeyhole size={18} />
                <div>
                  <b>
                    {t(
                      "Your account is awaiting admin approval",
                      "حسابك بانتظار موافقة المدير",
                    )}
                  </b>
                  <p>
                    {t(
                      "Content will appear once access is granted.",
                      "سيظهر لك المحتوى فور منحك صلاحيات الوصول.",
                    )}
                  </p>
                </div>
              </div>
            )}
            {view === "home" && (
              <HomeView
                session={session}
                content={content}
                navigate={navigate}
              />
            )}
            {isAccessKey(view) && view !== "anatomy" && (
              <ContentView
                view={view}
                items={viewItems}
                openQuiz={openQuiz}
                openChat={openChat}
                isAdmin={session?.role === "admin"}
                onAddContent={(kind) => {
                  setContentForm((form) => ({ ...form, kind }));
                  setAdminTab("content");
                  setView("admin");
                }}
              />
            )}
            {view === "anatomy" && <AnatomyView />}
            {view === "notes" && (
              <NotesView
                session={session}
                notes={notes}
                noteForm={noteForm}
                setNoteForm={setNoteForm}
                noteFileInputRef={noteFileInputRef}
                addNote={addNote}
                noteSubmitting={noteSubmitting}
              />
            )}
            {view === "admin" && session?.role === "admin" && (
              <fieldset disabled={saving} className="admin-fieldset">
                <AdminView
                  adminTab={adminTab}
                  setAdminTab={setAdminTab}
                  users={adminUsers}
                  newUser={newUser}
                  setNewUser={setNewUser}
                  addUser={addUser}
                  updateUser={updateUser}
                  form={contentForm}
                  setForm={setContentForm}
                  addContent={addContent}
                  content={content}
                  quizDraft={quizDraft}
                  setQuizDraft={setQuizDraft}
                />
              </fieldset>
            )}
          </main>
        </div>
        <Dialog
          open={Boolean(quiz)}
          onOpenChange={(open) => !open && setQuiz(null)}
        >
          <DialogContent dir={t("ltr", "rtl")} className="quiz-dialog">
            <DialogTitle>{quiz?.title || t("Quiz", "اختبار")}</DialogTitle>
            <DialogDescription>
              {parseQuiz(quiz).type === "tf"
                ? t(
                    "True/false quiz with answer explanations",
                    "اختبار صح أو خطأ مع تفسير الإجابات",
                  )
                : t(
                    "Multiple-choice quiz with answer explanations",
                    "اختبار اختيار من متعدد مع تفسير الإجابات",
                  )}
            </DialogDescription>
            {quizStep < quizQuestions.length ? (
              <>
                <div className="quiz-status">
                  <span>
                    {t("Question ", "السؤال ")}
                    {quizStep + 1} {t(" of ", " من ")}
                    {quizQuestions.length}
                  </span>
                  <span>
                    {quizScore} {t(" correct", " صحيحة")}
                  </span>
                </div>
                <Progress
                  value={((quizStep + 1) / quizQuestions.length) * 100}
                />
                <h3 className="quiz-question">
                  {quizQuestions[quizStep].question}
                </h3>
                {quizQuestions[quizStep].options.map((option, index) => (
                  <button
                    className={
                      "quiz-option " +
                      (quizChoice !== null
                        ? index === quizQuestions[quizStep].correct
                          ? "correct"
                          : index === quizChoice
                            ? "incorrect"
                            : ""
                        : "")
                    }
                    disabled={quizChoice !== null}
                    key={option}
                    onClick={() => {
                      setQuizChoice(index);
                      if (index === quizQuestions[quizStep].correct)
                        setQuizScore((score) => score + 1);
                    }}
                  >
                    <span>
                      {parseQuiz(quiz).type === "tf"
                        ? ""
                        : String.fromCharCode(65 + index)}
                    </span>
                    {option}
                    {quizChoice !== null &&
                      index === quizQuestions[quizStep].correct && (
                        <Check size={18} />
                      )}
                  </button>
                ))}
                {quizChoice !== null && (
                  <div className="quiz-explanation">
                    <b>
                      {quizChoice === quizQuestions[quizStep].correct
                        ? t("Correct answer", "إجابة صحيحة")
                        : t("Let's review the idea", "لنراجع الفكرة")}
                    </b>
                    <p>{quizQuestions[quizStep].explanation}</p>
                    <button
                      className="primary"
                      onClick={() => {
                        setQuizStep((step) => step + 1);
                        setQuizChoice(null);
                      }}
                    >
                      {quizStep === quizQuestions.length - 1
                        ? t("View result", "عرض النتيجة")
                        : t("Next question", "السؤال التالي")}
                      <ArrowLeft size={16} />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="quiz-result">
                <GraduationCap size={48} />
                <h2>{t("Quiz complete", "أنهيت الاختبار")}</h2>
                <strong>
                  {quizScore} / {quizQuestions.length}
                </strong>
                <p>
                  {t(
                    "You can try again to reinforce the concepts.",
                    "يمكنك إعادة المحاولة لتثبيت المفاهيم.",
                  )}
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    setQuizStep(0);
                    setQuizChoice(null);
                    setQuizScore(0);
                  }}
                >
                  {t("Retry quiz", "إعادة الاختبار")}
                </button>
              </div>
            )}
          </DialogContent>
        </Dialog>
        <Dialog
          open={Boolean(workspaceItem)}
          onOpenChange={(open) => {
            if (!open) {
              setWorkspaceItem(null);
              clearChatAttachment();
            }
          }}
        >
          <DialogContent dir={t("ltr", "rtl")} className="workspace-dialog">
            <DialogTitle>
              {workspaceItem?.title || t("Slide workspace", "مساحة الشريحة")}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("Slides and study assistant", "مواد التعلم ومساعد الدراسة")}
            </DialogDescription>
            {workspaceItem && (
              <div
                className={`pdf-workspace ${chatSidebarOpen ? "" : "chat-closed"}`}
              >
                <section className="pdf-viewer-panel">
                  <div className="pdf-toolbar">
                    <span>
                      <FileText size={16} />
                      {workspaceItem.title}
                    </span>
                    <div className="pdf-toolbar-actions">
                      {!chatSidebarOpen && (
                        <button
                          type="button"
                          className="secondary chat-toggle-button"
                          onClick={() => setChatSidebarOpen(true)}
                        >
                          {t("Show assistant", "فتح المساعد")}
                          <MessageSquare size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  {workspaceItem.fileUrl ? (
                    <PdfViewer key={workspaceItem.id} url={workspaceItem.fileUrl} language={language} onText={setSlideText} />
                  ) : (
                    <div className="empty pdf-empty">
                      <FileText size={28} />
                      <p>
                        {t(
                          "No PDF is available for this content yet.",
                          "لا يوجد ملف PDF لهذا المحتوى بعد.",
                        )}
                      </p>
                    </div>
                  )}
                </section>
                {chatSidebarOpen && (
                  <aside className="ai-sidebar">
                    <div className="ai-sidebar-header">
                      <span className="ai-sidebar-icon">
                        <MessageSquare size={20} />
                      </span>
                      <div>
                        <b>{t("Slide assistant", "مساعد الشريحة")}</b>
                        <span>
                          {t("Ask about the slide", "اسأل عن محتوى الشريحة")}
                        </span>
                        <small className="ai-model-label">
                          {chatModel}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="chat-quiz-button"
                        onClick={() =>
                          workspaceItem && startChatQuiz(workspaceItem)
                        }
                      >
                        {chatQuiz
                          ? t("Retry quiz", "إعادة الاختبار")
                          : t("Quiz me", "اختبرني")}
                        <Brain size={15} />
                      </button>
                      <button
                        type="button"
                        className="chat-reset-button"
                        aria-label={t("Start a new chat", "بدء محادثة جديدة")}
                        title={t("Start a new chat", "بدء محادثة جديدة")}
                        onClick={resetChat}
                      >
                        <Plus size={15} />
                      </button>
                      <button
                        type="button"
                        className="ai-close-button"
                        aria-label={t("Hide assistant", "إخفاء المساعد")}
                        onClick={() => setChatSidebarOpen(false)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="chat-messages">
                      {chatMessages.map((message, index) => (
                        <div
                          key={`${message.role}-${index}`}
                          className={`chat-message ${message.role}`}
                        >
                          <span>
                            {message.role === "assistant"
                              ? t("Assistant", "المساعد")
                              : t("You", "أنت")}
                          </span>
                          <p dir="auto">{message.text}</p>
                        </div>
                      ))}
                      {chatQuiz && chatQuizStep < chatQuiz.questions.length && (
                        <div className="chat-quiz-card">
                          <div className="chat-quiz-status">
                            <span>{t("Quiz me", "اختبرني")}</span>
                            <span>
                              {t("Question ", "السؤال ")}
                              {chatQuizStep + 1} {t(" of ", " من ")}
                              {chatQuiz.questions.length}
                            </span>
                          </div>
                          <h3>{chatQuiz.questions[chatQuizStep].question}</h3>
                          <div className="chat-quiz-options">
                            {chatQuiz.questions[chatQuizStep].options.map(
                              (option, index) => (
                                <button
                                  type="button"
                                  key={`${option}-${index}`}
                                  className={`chat-quiz-option ${chatQuizChoice !== null ? (index === chatQuiz.questions[chatQuizStep].correct ? "correct" : index === chatQuizChoice ? "incorrect" : "") : ""}`}
                                  disabled={chatQuizChoice !== null}
                                  onClick={() => answerChatQuiz(index)}
                                >
                                  {chatQuiz.type === "tf" ? (
                                    option
                                  ) : (
                                    <>
                                      <b>{String.fromCharCode(65 + index)}</b>
                                      {option}
                                    </>
                                  )}
                                </button>
                              ),
                            )}
                          </div>
                          {chatQuizChoice !== null && (
                            <div className="chat-quiz-feedback">
                              <b>
                                {chatQuizChoice ===
                                chatQuiz.questions[chatQuizStep].correct
                                  ? t("Correct answer", "إجابة صحيحة")
                                  : t("Let's review the idea", "لنراجع الفكرة")}
                              </b>
                              <p>
                                {chatQuiz.questions[chatQuizStep].explanation ||
                                  t(
                                    "Review this idea in the slide, then continue.",
                                    "راجع هذه الفكرة في الشريحة ثم واصل الاختبار.",
                                  )}
                              </p>
                              <button
                                type="button"
                                className="primary"
                                onClick={continueChatQuiz}
                              >
                                {chatQuizStep === chatQuiz.questions.length - 1
                                  ? t("View result", "عرض النتيجة")
                                  : t("Next question", "السؤال التالي")}
                                <ArrowLeft size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      {chatQuiz &&
                        chatQuizStep >= chatQuiz.questions.length && (
                          <div className="chat-quiz-result">
                            <GraduationCap size={30} />
                            <b>{t("Quiz complete", "أنهيت الاختبار")}</b>
                            <strong>
                              {chatQuizScore} / {chatQuiz.questions.length}
                            </strong>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() =>
                                workspaceItem && startChatQuiz(workspaceItem)
                              }
                            >
                              {t("Retry quiz", "إعادة الاختبار")}
                            </button>
                          </div>
                        )}
                    </div>
                    {chatBusy && (
                      <div
                        className="chat-message assistant chat-loading"
                        aria-live="polite"
                      >
                        <span>{t("Assistant", "المساعد")}</span>
                        <p>
                          {t(
                            "Analyzing your question and attachment...",
                            "جارٍ تحليل السؤال والمرفق...",
                          )}
                        </p>
                      </div>
                    )}
                    {chatAttachment && (
                      <div className="chat-attachment-preview">
                        {chatAttachment.type.startsWith("image/") ? (
                          <img
                            src={chatAttachment.url}
                            alt={chatAttachment.name}
                          />
                        ) : (
                          <FileText size={18} />
                        )}
                        <span>{chatAttachment.name}</span>
                        <button
                          type="button"
                          aria-label={t("Remove attachment", "إزالة المرفق")}
                          onClick={clearChatAttachment}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                    <form className="chat-form" onSubmit={askChat}>
                      <label
                        htmlFor="chat-attachment"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            document.getElementById("chat-attachment")?.click();
                          }
                        }}
                        className="chat-attach-button"
                        title={t(
                          "Attach image or text (15 MB max)",
                          "إرفاق صورة أو نص (حتى 15 ميغابايت)",
                        )}
                      >
                        <Paperclip size={16} />
                      </label>
                      <input
                        id="chat-attachment"
                        className="chat-file-input"
                        type="file"
                        accept="image/*,.txt,.md,.csv,.json"
                        onChange={handleChatAttachment}
                      />
                      <input
                        autoFocus
                        aria-label={t("Ask the assistant", "سؤال للمساعد")}
                        value={chatQuestion}
                        onChange={(event) =>
                          setChatQuestion(event.target.value)
                        }
                        placeholder={t(
                          "Ask a question or attach a file...",
                          "اكتب سؤالك أو أرفق ملفاً...",
                        )}
                      />
                      <button
                        aria-label={t("Send question", "إرسال السؤال")}
                        disabled={
                          chatBusy || (!chatQuestion.trim() && !chatAttachment)
                        }
                      >
                        <ArrowLeft size={17} />
                      </button>
                    </form>
                  </aside>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
        <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
          <DialogContent dir={t("ltr", "rtl")} className="account-dialog">
            <DialogTitle>
              {t("Your Medar account", "حسابك في مَدار")}
            </DialogTitle>
            <DialogDescription>
              {t("Student ID", "الرقم الجامعي")}: {session?.studentId}
            </DialogDescription>
            <div className="account-summary">
              <span className="avatar large">
                <UserRound size={22} />
              </span>
              <div>
                <b>{session?.displayName}</b>
                <small>
                  {session?.role === "admin"
                    ? t("Group admin", "مدير المجموعة")
                    : t("Student", "طالب")}{" "}
                  ·{" "}
                  {session?.status === "active"
                    ? t("Active account", "حساب نشط")
                    : t("Awaiting approval", "بانتظار الموافقة")}
                </small>
              </div>
            </div>
            <div className="account-access">
              <b>{t("Your access", "صلاحياتك")}</b>
              {accessKeys.map((key) => (
                <span
                  key={key}
                  className={canAccess(key) ? "access-on" : "access-off"}
                >
                  {canAccess(key) ? (
                    <Check size={14} />
                  ) : (
                    <LockKeyhole size={14} />
                  )}
                  {accessLabels[key]}
                </span>
              ))}
            </div>
            <a className="secondary full" href="/api/auth/logout">
              {t("Sign out", "تسجيل الخروج")}
            </a>
          </DialogContent>
        </Dialog>
      </SidebarProvider>
    );
  }

  function AuthView({
    mode,
    setMode,
    form,
    setForm,
    onSubmit,
    busy,
    error,
    onDemo,
  }: {
    mode: "login" | "signup";
    setMode: (mode: "login" | "signup") => void;
    form: { studentId: string; password: string; displayName: string };
    setForm: (value: {
      studentId: string;
      password: string;
      displayName: string;
    }) => void;
    onSubmit: (event: FormEvent) => void;
    busy: boolean;
    error: string;
    onDemo?: () => void;
  }) {
    const isLogin = mode === "login";
    return (
      <main className="auth-screen" dir={t("ltr", "rtl")}>
        <div className="auth-card auth-form-card">
          <button
            type="button"
            className="language-switch auth-language-switch"
            onClick={() => switchLanguage(t("ar", "en"))}
          >
            {t("العربية", "English")}
          </button>
          <span className="brand-icon">
            <Activity size={26} />
          </span>
          <h1>{t("Medar study space", "مساحة مَدار")}</h1>
          <p>
            {isLogin
              ? t(
                  "Sign in to access your lectures and group notes.",
                  "سجّل الدخول للوصول إلى محاضراتك وملاحظات مجموعتك.",
                )
              : t(
                  "Create an account and start studying medicine with your group.",
                  "أنشئ حسابك وابدأ رحلة دراسة الطب مع مجموعتك.",
                )}
          </p>
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              className={isLogin ? "active" : ""}
              onClick={() => setMode("login")}
            >
              {t("Sign in", "تسجيل الدخول")}
            </button>
            <button
              type="button"
              className={!isLogin ? "active" : ""}
              onClick={() => setMode("signup")}
            >
              {t("Create account", "إنشاء حساب")}
            </button>
          </div>
          <form className="auth-form" onSubmit={onSubmit}>
            {!isLogin && (
              <label>
                {t("Full name", "الاسم الكامل")}
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={form.displayName}
                  onChange={(event) =>
                    setForm({ ...form, displayName: event.target.value })
                  }
                  placeholder={t("e.g. Alex Morgan", "مثلاً: أحمد علي")}
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              {t("Student ID", "الرقم الجامعي")}
              <input
                required
                type="text"
                inputMode="text"
                value={form.studentId}
                onChange={(event) =>
                  setForm({ ...form, studentId: event.target.value })
                }
                placeholder={t("e.g. 202612345", "مثلاً: 202612345")}
                autoComplete="username"
              />
            </label>
            <label>
              {t("Password", "كلمة المرور")}
              <input
                required
                type="password"
                minLength={8}
                value={form.password}
                onChange={(event) =>
                  setForm({ ...form, password: event.target.value })
                }
                placeholder={t("At least 8 characters", "٨ أحرف على الأقل")}
                autoComplete={isLogin ? "current-password" : "new-password"}
              />
            </label>
            {error && (
              <div className="auth-error" role="alert">
                <LockKeyhole size={15} />
                {error}
              </div>
            )}
            <button
              className="primary auth-submit"
              type="submit"
              disabled={busy}
            >
              {busy
                ? t("Processing...", "جارٍ المعالجة...")
                : isLogin
                  ? t("Sign in to Medar", "دخول إلى المنصة")
                  : t("Create account", "إنشاء الحساب")}
              <ArrowLeft size={16} />
            </button>
          </form>
          {onDemo && (
            <div className="auth-demo">
              <button
                type="button"
                className="auth-submit"
                onClick={onDemo}
                disabled={busy}
              >
                {t("Try the demo, no account needed", "جرّب العرض التجريبي بدون حساب")}
              </button>
              <p>
                {t(
                  "Opens a sample student account with demo lectures and quizzes.",
                  "يفتح حساب طالب تجريبي بمحاضرات واختبارات نموذجية.",
                )}
              </p>
            </div>
          )}
          <p className="auth-switch">
            {isLogin
              ? t("No account yet?", "ليس لديك حساب؟")
              : t("Already have an account?", "لديك حساب بالفعل؟")}
            <button
              type="button"
              onClick={() => setMode(isLogin ? "signup" : "login")}
            >
              {isLogin
                ? t("Create one now", "أنشئ حساباً الآن")
                : t("Sign in", "سجّل الدخول")}
            </button>
          </p>
        </div>
      </main>
    );
  }

  function HomeView({
    session,
    content,
    navigate,
  }: {
    session: SessionUser | null;
    content: ContentItem[];
    navigate: (view: string) => void;
  }) {
    const quick = [
      {
        id: "classes",
        label: t("Slides", "مواد التعلم"),
        icon: BookOpen,
        access: "classes" as AccessKey,
      },
      {
        id: "recordings",
        label: t("Recordings", "التسجيلات"),
        icon: PlayCircle,
        access: "recordings" as AccessKey,
      },
      {
        id: "homeworks",
        label: t("Homework", "الواجبات"),
        icon: ClipboardList,
        access: "homeworks" as AccessKey,
      },
      {
        id: "quizzes",
        label: t("Quizzes", "الاختبارات"),
        icon: Brain,
        access: "quizzes" as AccessKey,
      },
    ];
    // Include the built-in demo materials so the quick counts match what
    // students can actually open during the first-user test.
    const availableContent = [...sampleContent, ...content];
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>
              {t("Welcome, ", "أهلاً بك، ")}
              {session?.displayName || t("medical student", "طالب الطب")}
            </h1>
            <p>
              {t(
                "Choose what you want to review today.",
                "اختر ما تريد مراجعته اليوم.",
              )}
            </p>
          </div>
          {session?.role === "admin" && (
            <button className="primary" onClick={() => navigate("admin")}>
              <ShieldCheck size={17} />
              {t("Manage group", "إدارة المجموعة")}
            </button>
          )}
        </div>
        <div className="quick-grid">
          {quick
            .filter((item) => canAccessForUser(session, item.access))
            .map((item) => (
              <button
                key={item.id}
                className="quick-card"
                onClick={() => navigate(item.id)}
              >
                <span className="quick-icon">
                  <item.icon size={24} />
                </span>
                <span>
                  <b>{item.label}</b>
                  <small>
                    {
                      availableContent.filter(
                        (entry) =>
                          (item.id === "recordings" &&
                            entry.kind === "audio") ||
                          entry.kind ===
                            (item.id === "classes"
                              ? "class"
                              : item.id === "recordings"
                                ? "video"
                                : item.id === "homeworks"
                                  ? "homework"
                                  : "quiz"),
                      ).length
                    }
                  </small>
                </span>
                <ArrowLeft size={17} />
              </button>
            ))}
        </div>
      </>
    );
  }

  function canAccessForUser(session: SessionUser | null, key: AccessKey) {
    return hasAccess(session, key);
  }

  function AnatomyView() {
    return (
      <section className="anatomy-section" dir={t("ltr", "rtl")}>
        <div className="page-heading compact-heading">
          <div>
            <h1>{t("3D Anatomy", "التشريح ثلاثي الأبعاد")}</h1>
            <p>
              {t(
                "Explore body layers and anatomical systems by rotating, zooming, and selecting.",
                "استكشف طبقات الجسم والأجهزة التشريحية بالتدوير والتكبير والتحديد.",
              )}
            </p>
          </div>
        </div>
        <div className="anatomy-card">
          <div className="anatomy-toolbar">
            <div>
              <b>Open Anatomy Atlas</b>
            </div>
            <a
              className="secondary"
              href="https://open-anatomy-atlas.vercel.app/"
              target="_blank"
              rel="noreferrer"
            >
              {t("Open in new window", "فتح في نافذة جديدة")}
              <ArrowLeft size={15} />
            </a>
          </div>
          <div className="anatomy-frame-wrap">
            <iframe
              className="anatomy-frame"
              title={t("3D anatomy viewer", "عارض التشريح ثلاثي الأبعاد")}
              src="https://open-anatomy-atlas.vercel.app/"
              allow="fullscreen; xr-spatial-tracking; accelerometer; gyroscope"
              allowFullScreen
              loading="lazy"
            />
          </div>
        </div>
      </section>
    );
  }

  function NotesView({
    session,
    notes,
    noteForm,
    setNoteForm,
    noteFileInputRef,
    addNote,
    noteSubmitting,
  }: {
    session: SessionUser | null;
    notes: NoteItem[];
    noteForm: { title: string; body: string; file: File | null };
    setNoteForm: (value: {
      title: string;
      body: string;
      file: File | null;
    }) => void;
    noteFileInputRef: React.RefObject<HTMLInputElement | null>;
    addNote: (event: FormEvent) => void;
    noteSubmitting: boolean;
  }) {
    return (
      <section className="notes-section">
        <div className="page-heading compact-heading">
          <div>
            <h1>{t("Group notes", "ملاحظات المجموعة")}</h1>
            <p>
              {t(
                "Write a useful idea or share a file with your classmates.",
                "اكتب فكرة مفيدة أو شارك ملفاً مع زملائك.",
              )}
            </p>
          </div>
        </div>
        <div className="notes-layout">
          <form className="notes-composer" onSubmit={addNote}>
            <div className="panel-heading">
              <div>
                <h2>{t("Write a note", "اكتب ملاحظة")}</h2>
              </div>
              <MessageSquare size={20} />
            </div>
            <label>
              {t("Note title", "عنوان الملاحظة")}
              <input
                required
                value={noteForm.title}
                onChange={(event) =>
                  setNoteForm({ ...noteForm, title: event.target.value })
                }
                placeholder={t(
                  "e.g. Key points about the cardiac cycle",
                  "مثلاً: نقاط مهمة عن الدورة القلبية",
                )}
              />
            </label>
            <label>
              {t("Note text", "نص الملاحظة")}
              <textarea
                value={noteForm.body}
                onChange={(event) =>
                  setNoteForm({ ...noteForm, body: event.target.value })
                }
                placeholder={t(
                  "Write a summary, question, or quick tip...",
                  "اكتب ملخصاً أو سؤالاً أو فائدة سريعة...",
                )}
              />
            </label>
            <label className="note-file-field">
              <span>
                <Upload size={17} />
                {t("Attach a text file or PDF", "إرفاق ملف نصي أو PDF")}
              </span>
              <input
                ref={noteFileInputRef}
                type="file"
                accept=".pdf,.txt,.md,.rtf,.doc,.docx,application/pdf,text/plain,text/markdown,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(event) =>
                  setNoteForm({
                    ...noteForm,
                    file: event.target.files?.[0] || null,
                  })
                }
              />
              <small>
                {noteForm.file?.name ||
                  t(
                    "PDF, TXT, or Word · up to 20 MB",
                    "PDF أو TXT أو Word · حتى 20 ميغابايت",
                  )}
              </small>
            </label>
            <div className="note-author-line">
              <span className="avatar">
                <UserRound size={15} />
              </span>
              <span>
                {t("Your name will appear as: ", "سيظهر اسمك: ")}
                <b>
                  {session?.displayName || t("medical student", "طالب الطب")}
                </b>
              </span>
            </div>
            <button
              className="primary"
              type="submit"
              disabled={
                session?.status !== "active" ||
                noteSubmitting ||
                !noteForm.title.trim() ||
                (!noteForm.body.trim() && !noteForm.file)
              }
            >
              <Plus size={17} />
              {noteSubmitting
                ? t("Publishing...", "جارٍ النشر...")
                : t("Publish note", "نشر الملاحظة")}
            </button>
          </form>
          <section className="notes-list-panel">
            <div className="panel-heading">
              <div>
                <h2>{t("Classmates' notes", "ملاحظات الزملاء")}</h2>
                <span>
                  {notes.length} {t(" note", " ملاحظة")}
                </span>
              </div>
              <Users size={20} />
            </div>
            {notes.length ? (
              <div className="notes-list">
                {notes.map((note) => (
                  <article className="note-card" key={note.id}>
                    <header>
                      <span className="avatar">
                        <UserRound size={16} />
                      </span>
                      <div>
                        <b>{note.authorName}</b>
                        <small>{formatNoteDate(note.createdAt)}</small>
                      </div>
                    </header>
                    <h3>{note.title}</h3>
                    {note.body && <p dir="auto">{note.body}</p>}
                    {note.fileUrl && (
                      <a
                        className="note-file-link"
                        href={note.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <FileText size={18} />
                        <span>
                          <b>
                            {note.fileName || t("Attached file", "ملف مرفق")}
                          </b>
                          <small>
                            {note.fileType === "application/pdf"
                              ? "PDF"
                              : t("Text file", "ملف نصي")}
                            {note.fileSize
                              ? ` · ${(note.fileSize / 1024 / 1024).toFixed(1)} MB`
                              : ""}
                          </small>
                        </span>
                        <ArrowLeft size={15} />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="notes-empty">
                <MessageSquare size={30} />
                <b>{t("No notes yet", "لا توجد ملاحظات بعد")}</b>
                <span>
                  {t(
                    "Be the first to share a study tip or file.",
                    "كن أول من يشارك فائدة أو ملفاً دراسياً.",
                  )}
                </span>
              </div>
            )}
          </section>
        </div>
      </section>
    );
  }

  function ContentView({
    view,
    items,
    openQuiz,
    openChat,
    isAdmin,
    onAddContent,
  }: {
    view: string;
    items: ContentItem[];
    openQuiz: (item: ContentItem) => void;
    openChat: (item: ContentItem) => void;
    isAdmin: boolean;
    onAddContent: (kind: ContentKind) => void;
  }) {
    const titles: Record<string, string> = {
      classes: t("Slides", "مواد التعلم"),
      recordings: t("Recordings", "التسجيلات"),
      homeworks: t("Homework", "الواجبات"),
      quizzes: t("Quizzes", "الاختبارات"),
    };
    const addKinds: Record<string, ContentKind> = {
      classes: "class",
      recordings: "video",
      homeworks: "homework",
      quizzes: "quiz",
    };
    return (
      <section className="content-section">
        <div className="page-heading compact-heading">
          <div>
            <h1>{titles[view]}</h1>
          </div>
          {isAdmin && (
            <button
              className="primary page-add-button"
              onClick={() => onAddContent(addKinds[view])}
            >
              <Plus size={17} />
              {t("Add ", "إضافة ")}
              {view === "classes"
                ? t("Slide", "مادة تعلم")
                : view === "recordings"
                  ? t("Recording", "تسجيل")
                  : view === "homeworks"
                    ? t("Homework", "واجب")
                    : t("Quiz", "اختبار")}
            </button>
          )}
        </div>
        {items.length ? (
          <div className="content-grid">
            {items.map((item) => (
              <ContentCard
                item={item}
                key={`${item.id}-${item.kind}`}
                openQuiz={openQuiz}
                openChat={openChat}
              />
            ))}
          </div>
        ) : (
          <div className="simple-panel empty-panel">
            <BookOpen size={32} />
            <h2>{t("No content yet", "لا يوجد محتوى بعد")}</h2>
            <p>
              {t(
                "Content will appear here when the admin adds it.",
                "سيظهر المحتوى هنا عندما يضيفه المدير.",
              )}
            </p>
            {isAdmin && (
              <button
                className="secondary"
                onClick={() => onAddContent(addKinds[view])}
              >
                <Plus size={16} />
                {t("Add first content", "إضافة أول محتوى")}
              </button>
            )}
          </div>
        )}
      </section>
    );
  }

  function ContentCard({
    item,
    openQuiz,
    openChat,
  }: {
    item: ContentItem;
    openQuiz: (item: ContentItem) => void;
    openChat: (item: ContentItem) => void;
  }) {
    const Icon = kindIcons[item.kind];
    return (
      <article className="content-card">
        <div className={`content-card-icon ${item.kind}`}>
          <Icon size={24} />
        </div>
        <div className="content-card-type">
          {kindLabels[item.kind]}
          {item.dueAt && (
            <span>
              <CalendarDays size={13} />
              {item.dueAt}
            </span>
          )}
        </div>
        <h2>{item.title}</h2>
        {item.description && <p>{item.description}</p>}
        {item.kind === "video" && item.fileUrl && (
          <video controls preload="metadata" src={item.fileUrl} />
        )}
        {item.kind === "audio" && item.fileUrl && (
          <audio controls src={item.fileUrl} />
        )}
        {item.kind === "class" && (
          <div className="content-actions">
            <button
              className="secondary content-action"
              onClick={() => openChat(item)}
            >
              <FileText size={16} />
              {t("Open slide", "فتح الشريحة")}
            </button>
          </div>
        )}
        {item.kind === "video" && item.externalUrl && (
          <a
            className="secondary content-action"
            href={item.externalUrl}
            target="_blank"
            rel="noreferrer"
          >
            <Video size={16} />
            {t("Open video", "فتح الفيديو")}
          </a>
        )}
        {item.kind === "audio" && item.externalUrl && (
          <a
            className="secondary content-action"
            href={item.externalUrl}
            target="_blank"
            rel="noreferrer"
          >
            <AudioLines size={16} />
            {t("Open recording", "فتح التسجيل")}
          </a>
        )}
        {item.kind === "homework" && (item.fileUrl || item.externalUrl) && (
          <a
            className="secondary content-action"
            href={item.fileUrl || item.externalUrl!}
            target="_blank"
            rel="noreferrer"
          >
            <FileText size={16} />
            {t("Open homework", "فتح الواجب")}
          </a>
        )}
        {item.kind === "quiz" && (
          <button
            className="primary content-action"
            onClick={() => openQuiz(item)}
          >
            <Brain size={16} />
            {t("Start quiz", "بدء الاختبار")}
          </button>
        )}
        {item.id < 0 && (
          <span className="sample-badge">{t("Demo", "نموذج تجريبي")}</span>
        )}
      </article>
    );
  }

  function AdminView({
    adminTab,
    setAdminTab,
    users,
    newUser,
    setNewUser,
    addUser,
    updateUser,
    form,
    setForm,
    addContent,
    content,
    quizDraft,
    setQuizDraft,
  }: {
    adminTab: "users" | "content";
    setAdminTab: (tab: "users" | "content") => void;
    users: AdminUser[];
    newUser: {
      studentId: string;
      displayName: string;
      role: string;
      access: Access;
    };
    setNewUser: (value: {
      studentId: string;
      displayName: string;
      role: string;
      access: Access;
    }) => void;
    addUser: (event: FormEvent) => void;
    updateUser: (user: AdminUser, patch: Partial<AdminUser>) => void;
    form: {
      kind: ContentKind;
      title: string;
      description: string;
      externalUrl: string;
      dueAt: string;
      file: File | null;
    };
    setForm: (value: {
      kind: ContentKind;
      title: string;
      description: string;
      externalUrl: string;
      dueAt: string;
      file: File | null;
    }) => void;
    addContent: (event: FormEvent) => void;
    content: ContentItem[];
    quizDraft: QuizDraft;
    setQuizDraft: (value: QuizDraft) => void;
  }) {
    function updateQuizQuestion(index: number, patch: Partial<QuizQuestion>) {
      setQuizDraft({
        ...quizDraft,
        questions: quizDraft.questions.map((question, questionIndex) =>
          questionIndex === index ? { ...question, ...patch } : question,
        ),
      });
    }
    function changeQuizType(type: QuizDraft["type"]) {
      setQuizDraft({
        type,
        questions: quizDraft.questions.map((question) => ({
          ...question,
          options:
            type === "tf"
              ? [t("True", "صح"), t("False", "خطأ")]
              : question.options.length >= 3
                ? question.options.slice(0, 4)
                : ["", "", ""],
          correct: Math.min(question.correct, type === "tf" ? 1 : 2),
        })),
      });
    }
    function addQuizQuestion() {
      setQuizDraft({
        ...quizDraft,
        questions: [...quizDraft.questions, blankQuizQuestion(quizDraft.type)],
      });
    }
    function removeQuizQuestion(index: number) {
      if (quizDraft.questions.length === 1) return;
      setQuizDraft({
        ...quizDraft,
        questions: quizDraft.questions.filter(
          (_, questionIndex) => questionIndex !== index,
        ),
      });
    }
    return (
      <section className="admin-section">
        <div className="page-heading compact-heading">
          <div>
            <h1>{t("Admin", "الإدارة")}</h1>
            <p>
              {t(
                "Add students and choose what each person can access.",
                "أضف الطلاب وحدد ما يمكن لكل واحد منهم فتحه.",
              )}
            </p>
          </div>
          <span className="admin-badge">
            <ShieldCheck size={16} />
            {t("Admin", "مدير")}
          </span>
        </div>
        <div className="admin-tabs">
          <button
            className={adminTab === "users" ? "active" : ""}
            onClick={() => setAdminTab("users")}
          >
            <Users size={17} />
            {t("Student accounts", "حسابات الطلاب")}
          </button>
          <button
            className={adminTab === "content" ? "active" : ""}
            onClick={() => setAdminTab("content")}
          >
            <Upload size={17} />
            {t("Add content", "إضافة محتوى")}
          </button>
        </div>
        {adminTab === "users" ? (
          <div className="admin-users-layout">
            <form className="admin-panel add-user-panel" onSubmit={addUser}>
              <div className="panel-heading">
                <h2>{t("Add account", "إضافة حساب")}</h2>
                <span>{t("By student ID", "بالرقم الجامعي")}</span>
              </div>
              <label>
                {t("Display name", "اسم المستخدم")}
                <input
                  value={newUser.displayName}
                  onChange={(event) =>
                    setNewUser({ ...newUser, displayName: event.target.value })
                  }
                  placeholder={t("e.g. Alex Morgan", "مثلاً: أحمد علي")}
                />
              </label>
              <label>
                {t("Student ID", "الرقم الجامعي")}
                <input
                  type="text"
                  required
                  value={newUser.studentId}
                  onChange={(event) =>
                    setNewUser({ ...newUser, studentId: event.target.value })
                  }
                  placeholder={t("e.g. 202612345", "مثلاً: 202612345")}
                />
              </label>
              <label>
                {t("Account type", "نوع الحساب")}
                <select
                  value={newUser.role}
                  onChange={(event) =>
                    setNewUser({ ...newUser, role: event.target.value })
                  }
                >
                  <option value="student">{t("Student", "طالب")}</option>
                  <option value="admin">{t("Admin", "مدير")}</option>
                </select>
              </label>
              <div className="access-editor">
                <b>{t("Initial access", "الصلاحيات الأولية")}</b>
                {accessKeys.map((key) => (
                  <label className="check-row" key={key}>
                    <input
                      type="checkbox"
                      checked={newUser.access[key]}
                      onChange={(event) =>
                        setNewUser({
                          ...newUser,
                          access: {
                            ...newUser.access,
                            [key]: event.target.checked,
                          },
                        })
                      }
                    />
                    {accessLabels[key]}
                  </label>
                ))}
              </div>
              <button className="primary" type="submit">
                <Plus size={17} />
                {t("Add account", "إضافة الحساب")}
              </button>
            </form>
            <div className="admin-panel">
              <div className="panel-heading">
                <h2>{t("Current accounts", "الحسابات الحالية")}</h2>
                <span>
                  {users.length} {t(" account", " حساب")}
                </span>
              </div>
              <div className="user-list">
                {users.map((user) => (
                  <article className="user-row" key={user.id}>
                    <div className="user-main">
                      <span className="avatar">
                        <UserRound size={16} />
                      </span>
                      <span>
                        <b>{user.displayName}</b>
                        <small>
                          {t("Student ID", "الرقم الجامعي")}: {user.studentId} ·{" "}
                          {user.role === "admin"
                            ? t("Admin", "مدير")
                            : user.status === "active"
                              ? t("Active", "نشط")
                              : t("Awaiting approval", "بانتظار الموافقة")}
                        </small>
                      </span>
                    </div>
                    <div className="user-access">
                      {accessKeys.map((key) => (
                        <label key={key} title={accessLabels[key]}>
                          <input
                            type="checkbox"
                            checked={user.role === "admin" || user.access[key]}
                            disabled={user.role === "admin"}
                            onChange={(event) =>
                              updateUser(user, {
                                access: {
                                  ...user.access,
                                  [key]: event.target.checked,
                                },
                              })
                            }
                          />
                          <span>{accessLabels[key]}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      className="status-toggle"
                      onClick={() =>
                        updateUser(user, {
                          status:
                            user.status === "active" ? "pending" : "active",
                        })
                      }
                    >
                      {user.status === "active"
                        ? t("Pause account", "إيقاف مؤقت")
                        : t("Activate account", "تفعيل الحساب")}
                    </button>
                  </article>
                ))}
                {!users.length && (
                  <div className="empty-inline">
                    {t("No accounts added yet.", "لم تتم إضافة حسابات بعد.")}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="admin-content-layout">
            <form className="admin-panel content-form" onSubmit={addContent}>
              <div className="panel-heading">
                <h2>{t("Add lesson or activity", "إضافة درس أو نشاط")}</h2>
              </div>
              <label>
                {t("Content type", "نوع المحتوى")}
                <select
                  value={form.kind}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      kind: event.target.value as ContentKind,
                    })
                  }
                >
                  <option value="class">{t("Slide", "مادة تعلم")}</option>
                  <option value="video">
                    {t("Recorded video", "فيديو مسجل")}
                  </option>
                  <option value="audio">
                    {t("Audio recording", "تسجيل صوتي")}
                  </option>
                  <option value="homework">{t("Homework", "واجب")}</option>
                  <option value="quiz">{t("Quiz", "اختبار")}</option>
                </select>
              </label>
              <label>
                {t("Title", "العنوان")}
                <input
                  required
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder={t("Content title", "عنوان المحتوى")}
                />
              </label>
              <label>
                {t("Description", "الوصف")}
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder={t(
                    "Short notes for students",
                    "ملاحظات قصيرة للطلاب",
                  )}
                />
              </label>
              <label>
                {t("Optional external link", "رابط خارجي اختياري")}
                <input
                  value={form.externalUrl}
                  onChange={(event) =>
                    setForm({ ...form, externalUrl: event.target.value })
                  }
                  placeholder="https://..."
                />
              </label>
              {form.kind === "homework" && (
                <label>
                  {t("Due date", "موعد التسليم")}
                  <input
                    type="date"
                    value={form.dueAt}
                    onChange={(event) =>
                      setForm({ ...form, dueAt: event.target.value })
                    }
                  />
                </label>
              )}
              {form.kind === "quiz" && (
                <div className="quiz-template-builder">
                  <div className="quiz-template-heading">
                    <div>
                      <b>{t("Quiz template", "قالب الاختبار")}</b>
                      <span>
                        {t(
                          "Create multiple-choice or true/false questions",
                          "أنشئ أسئلة اختيار من متعدد أو صح / خطأ",
                        )}
                      </span>
                    </div>
                    <div className="quiz-template-switch">
                      <button
                        type="button"
                        className={quizDraft.type === "mcq" ? "active" : ""}
                        onClick={() => changeQuizType("mcq")}
                      >
                        MCQ
                      </button>
                      <button
                        type="button"
                        className={quizDraft.type === "tf" ? "active" : ""}
                        onClick={() => changeQuizType("tf")}
                      >
                        {t("True / False", "صح / خطأ")}
                      </button>
                    </div>
                  </div>
                  {quizDraft.questions.map((question, questionIndex) => (
                    <div className="quiz-draft-card" key={questionIndex}>
                      <div className="quiz-draft-title">
                        <b>
                          {t("Question ", "السؤال ")}
                          {questionIndex + 1}
                        </b>
                        {quizDraft.questions.length > 1 && (
                          <button
                            type="button"
                            className="quiz-remove-button"
                            onClick={() => removeQuizQuestion(questionIndex)}
                          >
                            {t("Remove", "حذف")}
                          </button>
                        )}
                      </div>
                      <label>
                        {t("Question text", "نص السؤال")}
                        <textarea
                          required
                          value={question.question}
                          onChange={(event) =>
                            updateQuizQuestion(questionIndex, {
                              question: event.target.value,
                            })
                          }
                          placeholder={t(
                            "Write a clear question",
                            "اكتب سؤالاً واضحاً",
                          )}
                        />
                      </label>
                      {quizDraft.type === "mcq" && (
                        <div className="quiz-option-fields">
                          {question.options.map((option, optionIndex) => (
                            <label key={optionIndex}>
                              {t("Option ", "الخيار ")}
                              {String.fromCharCode(65 + optionIndex)}
                              <input
                                required
                                value={option}
                                onChange={(event) =>
                                  updateQuizQuestion(questionIndex, {
                                    options: question.options.map(
                                      (value, index) =>
                                        index === optionIndex
                                          ? event.target.value
                                          : value,
                                    ),
                                  })
                                }
                                placeholder={t(
                                  `Option ${optionIndex + 1}`,
                                  `الخيار ${optionIndex + 1}`,
                                )}
                              />
                            </label>
                          ))}
                        </div>
                      )}
                      <div className="quiz-answer-row">
                        <span>{t("Correct answer", "الإجابة الصحيحة")}</span>
                        {question.options.map((option, optionIndex) => (
                          <button
                            type="button"
                            key={optionIndex}
                            className={
                              question.correct === optionIndex ? "active" : ""
                            }
                            onClick={() =>
                              updateQuizQuestion(questionIndex, {
                                correct: optionIndex,
                              })
                            }
                          >
                            {quizDraft.type === "tf"
                              ? option
                              : String.fromCharCode(65 + optionIndex)}
                          </button>
                        ))}
                      </div>
                      <label>
                        {t("Answer explanation", "تفسير الإجابة")}
                        <textarea
                          value={question.explanation}
                          onChange={(event) =>
                            updateQuizQuestion(questionIndex, {
                              explanation: event.target.value,
                            })
                          }
                          placeholder={t(
                            "Explain why the answer is correct",
                            "اشرح سبب صحة الإجابة",
                          )}
                        />
                      </label>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="secondary add-question-button"
                    onClick={addQuizQuestion}
                  >
                    <Plus size={15} />
                    {t("Add question", "إضافة سؤال")}
                  </button>
                </div>
              )}
              <label className="file-field">
                <Upload size={18} />
                {t("Optional file", "ملف اختياري")}
                <input
                  type="file"
                  accept={
                    form.kind === "video"
                      ? "video/*"
                      : form.kind === "audio"
                        ? "audio/*"
                        : ".pdf,application/pdf"
                  }
                  onChange={(event) =>
                    setForm({ ...form, file: event.target.files?.[0] || null })
                  }
                />
                <small>
                  {form.file?.name ||
                    t("PDF, video, or audio", "PDF أو فيديو أو صوت")}
                </small>
              </label>
              <button className="primary" type="submit">
                <Plus size={17} />
                {t("Publish content", "نشر المحتوى")}
              </button>
            </form>
            <div className="admin-panel">
              <div className="panel-heading">
                <h2>{t("Published content", "المحتوى المنشور")}</h2>
                <span>
                  {content.length} {t(" item", " عنصر")}
                </span>
              </div>
              <div className="published-list">
                {content.map((item) => (
                  <div
                    className="published-row"
                    key={`${item.id}-${item.kind}`}
                  >
                    <span className={`content-card-icon small ${item.kind}`}>
                      {kindIcons[item.kind]({ size: 16 })}
                    </span>
                    <span>
                      <b>{item.title}</b>
                      <small>{kindLabels[item.kind]}</small>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }
  return StudyApp;
}
