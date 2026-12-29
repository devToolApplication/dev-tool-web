import type { BlockDto, BlockModelsDto, DataTagDto, LocalizedText, ModelRoleDto } from '../../models/workflow.dto';

const text = (vi: string, en: string): LocalizedText => ({ vi, en });
const tag = (key: string, vi: string, en: string): DataTagDto => ({ key, label: text(vi, en) });

const source = tag('source', 'Câu gốc', 'Source text');
const translation = tag('translation', 'Bản dịch', 'Translation');
const passed = tag('passed', 'Bản dịch đã đạt', 'Approved translation');
const reviewNotes = tag('review-notes', 'Góp ý', 'Review notes');
const summary = tag('summary', 'Tóm tắt chương', 'Chapter summary');
const segments = tag('segments', 'Các đoạn cần xử lý', 'Segments to process');

export const DEMO_ROLES: readonly ModelRoleDto[] = [
  { key: 'translate', name: text('Model dịch', 'Translation model'), hint: text('Dùng cho dịch và sửa', 'For translation and revisions') },
  { key: 'review', name: text('Model chấm', 'Review model'), hint: text('Khác model dịch, để không tự chấm bài mình', 'Separate from the translation model for independent review') },
  { key: 'cheap', name: text('Model rẻ', 'Low-cost model'), hint: text('Việc đơn giản: tóm tắt, sự kiện', 'Simple tasks: summaries and events') },
  { key: 'fast', name: text('Model nhanh', 'Fast model'), hint: text('Khi cần kết quả sớm', 'When results are needed quickly') },
];

export const DEMO_BLOCK_MODELS: Readonly<Record<string, BlockModelsDto>> = {
  translate: {
    models: [
      { provider: 'demo-provider', model: 'demo-translate-v1' },
      { provider: 'demo-provider', model: 'demo-balanced-v2' },
    ],
    aliases: {
      translate: { provider: 'demo-provider', model: 'demo-translate-v1' },
      fast: { provider: 'demo-provider', model: 'demo-translate-v1' },
    },
  },
  qa: {
    models: [
      { provider: 'demo-provider', model: 'demo-review-v1' },
      { provider: 'demo-provider', model: 'demo-balanced-v2' },
    ],
    aliases: { review: { provider: 'demo-provider', model: 'demo-review-v1' } },
  },
};

export const DEMO_FUNCTIONS = ['translate', 'summarize', 'review', 'extract'];

export const DEMO_BLOCKS: readonly BlockDto[] = [
  {
    key: 'translate', service: 'novel-translate-service', group: text('Dịch', 'Translation'),
    name: text('Dịch chương', 'Translate chapter'), description: text('AI dịch chương từ câu gốc.', 'AI translates a chapter from its source text.'),
    kind: 'service', needs: [source], gives: [translation], revokes: ['passed'], outcomes: [], usesAi: true, defaultModelRole: 'translate', prompts: [{ key: 'translation.common', name: text('Chỉ dẫn dịch chung', 'Shared translation instructions') }], variables: [source, translation, segments], live: true,
  },
  {
    key: 'qa', service: 'novel-translate-service', group: text('Dịch', 'Translation'),
    name: text('Chấm bản dịch', 'Review translation'), description: text('Một AI khác so bản dịch với câu gốc.', 'A separate AI compares the translation with the source text.'),
    kind: 'service', needs: [source, translation], gives: [], revokes: [],
    outcomes: [
      { key: 'pass', label: text('Đạt', 'Pass'), gives: [passed] },
      { key: 'fail', label: text('Chưa đạt', 'Needs revision'), gives: [reviewNotes] },
    ],
    usesAi: true, defaultModelRole: 'review', prompts: [], variables: [source, translation, passed, reviewNotes], live: true,
  },
  {
    key: 'fix', service: 'novel-translate-service', group: text('Dịch', 'Translation'),
    name: text('Sửa theo góp ý', 'Revise from feedback'), description: text('Chỉ sửa những câu bước chấm chỉ ra.', 'Revises only the sentences identified by review.'),
    kind: 'service', needs: [translation, reviewNotes], gives: [translation], revokes: ['passed'], outcomes: [], usesAi: true, defaultModelRole: 'translate', prompts: [{ key: 'translation.common', name: text('Chỉ dẫn dịch chung', 'Shared translation instructions') }], variables: [translation, reviewNotes, segments], live: true,
  },
  {
    key: 'context', service: 'novel-translate-service', group: text('Ghi nhớ', 'Memory'),
    name: text('Ghi ngữ cảnh', 'Record context'), description: text('Nhớ thuật ngữ và văn phong mới gặp.', 'Remembers newly encountered terms and writing style.'),
    kind: 'service', needs: [passed], gives: [tag('context', 'Ngữ cảnh', 'Context')], revokes: [], outcomes: [], usesAi: true, defaultModelRole: 'translate', prompts: [], live: true,
  },
  {
    key: 'summary', service: 'novel-translate-service', group: text('Ghi nhớ', 'Memory'),
    name: text('Tóm tắt chương', 'Summarize chapter'), description: text('Tóm tắt để các chương sau dùng.', 'Summarizes the chapter for later chapters.'),
    kind: 'service', needs: [passed], gives: [summary], revokes: [], outcomes: [], usesAi: true, defaultModelRole: 'cheap', prompts: [], live: true,
  },
  {
    key: 'relations', service: 'novel-translate-service', group: text('Ghi nhớ', 'Memory'),
    name: text('Quan hệ nhân vật', 'Character relationships'), description: text('Cập nhật ai là gì của ai.', 'Updates who is related to whom.'),
    kind: 'service', needs: [passed, summary], gives: [tag('relations', 'Quan hệ', 'Relationships')], revokes: [], outcomes: [], usesAi: true, defaultModelRole: 'cheap', prompts: [], live: true,
  },
  {
    key: 'events', service: 'novel-translate-service', group: text('Ghi nhớ', 'Memory'),
    name: text('Sự kiện', 'Events'), description: text('Ghi lại chuyện đáng nhớ.', 'Records notable events.'),
    kind: 'service', needs: [passed], gives: [tag('events', 'Sự kiện', 'Events')], revokes: [], outcomes: [], usesAi: true, defaultModelRole: 'fast', prompts: [], live: true,
  },
  {
    key: 'approve', service: 'novel-translate-service', group: text('Dịch', 'Translation'),
    name: text('Chờ người duyệt', 'Wait for approval'), description: text('Luồng đứng ở đây tới khi bạn bấm duyệt.', 'The flow waits here until you approve it.'),
    kind: 'human', needs: [translation], gives: [], revokes: [],
    outcomes: [
      { key: 'approved', label: text('Duyệt', 'Approve'), gives: [passed] },
      { key: 'rejected', label: text('Từ chối', 'Reject'), gives: [reviewNotes] },
    ],
    usesAi: false, defaultModelRole: null, prompts: [], live: true,
  },
];
