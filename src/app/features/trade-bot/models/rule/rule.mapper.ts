import { oneOf } from '../status';
import { RULE_STATUS, type Rule } from './rule.model';
import { dto, dtoList, numOr0, strOrNull, type Dto } from '../dto';

const concepts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Dòng của `GET /rules` (`RuleResponse`): evaluator nằm trong spec, số setup dùng chỉ có ở chi tiết. */
export function toRuleListItem(d: Dto): Rule {
  const spec = dto(d['spec']);
  return {
    code: String(d['code']),
    name: String(d['name'] ?? ''),
    concepts: concepts(d['concepts']),
    evaluator: strOrNull(spec['evaluator']) ?? strOrNull(dto(spec['rule'])['evaluator']) ?? strOrNull(spec['kind']) ?? '',
    version: numOr0(d['version']),
    status: oneOf(RULE_STATUS, d['status']) ?? 'DRAFT',
    setupCount: 0,
    spec,
  };
}

/** `RuleDetailResponse` + `RuleResponse` của phiên bản mới nhất. */
export function toRule(detail: Dto, version: Dto): Rule {
  return {
    ...toRuleListItem({ ...version, code: detail['code'], name: detail['name'], concepts: detail['concepts'] }),
    evaluator: String(detail['evaluator'] ?? ''),
    setupCount: dtoList(detail['usedBySetups']).length,
  };
}
