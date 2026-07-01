export interface ResourceViewTemplate {
  resourceType: string;
  subType: string;
  label: string;
  icon?: string;
  idField: string;
  groups: TemplateGroup[];
  subTemplates?: Record<string, SubTemplate>;
}

export interface SubTemplate {
  groups: TemplateGroup[];
}

export interface HideWhen {
  path: string;
  equals?: any;
  notEquals?: any;
}

export interface TemplateGroup {
  name: string;
  fields: TemplateField[];
  hideWhen?: HideWhen;
}

export type TemplateField = SingleField | MultiField | TableField | RawField;

export interface SingleField {
  key: string;
  label: string;
  type: 'single';
  value: string;
  isTemplate?: boolean;
  suffix?: string;
  mono?: boolean;
  fullWidth?: boolean;
  hideWhenEmpty?: boolean;
  hideWhen?: HideWhen;
  detailSource?: string;
  details?: FieldDetails;
  cardMenus?: MenuAction[];
}

export interface MultiField {
  key: string;
  label: string;
  type: 'multi';
  source: string;
  valueField?: string;
  hideWhen?: HideWhen;
  cardMenus?: MenuAction[];
}

export interface TableField {
  key: string;
  label: string;
  type: 'table';
  source: string;
  sourceType?: 'map' | 'wrap';
  filter?: { field: string; value: string | number | boolean };
  columns: TemplateColumn[];
  details?: FieldDetails;
  hideWhen?: HideWhen;
  rowMenus?: MenuAction[];
  cardMenus?: MenuAction[];
}

export interface FieldDetails {
  mode: 'template' | 'yaml' | 'inline';
  ref?: string;
  groups?: TemplateGroup[];
  titleField?: string;
  subtitleField?: string;
}

export interface TemplateColumn {
  key: string;
  label: string;
  isStatus?: boolean;
}

export interface MenuAction {
  id: string;
  label: string;
  icon?: string;
}

export interface MenuActionEvent {
  menuId: string;
  level: 'row' | 'card';
  fieldKey: string;
  row?: any;
}

export interface RawField {
  key: string;
  label: string;
  type: 'raw';
  source: string;
  expanded?: boolean;
  hideWhen?: HideWhen;
  cardMenus?: MenuAction[];
}
