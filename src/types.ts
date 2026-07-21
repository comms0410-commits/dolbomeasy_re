export type SchoolProfile = {
  schoolName: string; schoolYear: string; departmentName: string; managerName: string;
  officePhone: string; region: string; classCount: number; studentCount: number;
  startTime: string; endTime: string;
};

export type Workspace = {
  id: string; workspaceName: string; schoolProfile: SchoolProfile;
  createdAt: string; updatedAt: string; drafts: Record<string, Draft>;
  documentTemplates: Record<string, DocumentTemplate>;
};

export type Draft = { formId: string; values: Record<string, string>; content: string; updatedAt: string };

export type DocumentTemplate = {
  id: string;
  name: string;
  description: string;
  format?: 'docx';
  fileName?: string;
  fileSize?: number;
  fileDataBase64?: string;
  bodyMarker?: '{{본문}}';
  detectedTextLength?: number;
  content: string;
  sourceFormId?: string;
  sourceProfile?: Partial<SchoolProfile>;
  sourceValues?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
};

export type FormCategory = 'setup'|'plan'|'safety'|'evaluation'|'instructor'|'volunteer'|'snack'|'budget';
export type FormTemplate = {
  id: string; code: string; title: string; category: FormCategory; description: string;
  timing: string; fields: { key: string; label: string; type?: string; placeholder?: string }[];
  checklist: string[];
};
