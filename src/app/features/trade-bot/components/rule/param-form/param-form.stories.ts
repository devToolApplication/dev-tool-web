import type { Meta, StoryObj } from '@storybook/angular-vite';
import { moduleMetadata } from '@storybook/angular-vite';
import { SharedModule } from '@shared/shared.module';
import type { CatalogEntry } from '../../../models/rule/rule.model';
import { ParamFieldComponent } from './param-field.component';
import { ParamFormComponent } from './param-form.component';

const p = (over: Partial<CatalogEntry['params'][number]>) => ({ name: 'x', kind: 'number' as const, min: null, max: null, default: null, step: null, values: [], required: false, defaultValue: undefined, ...over });
const entry = (params: CatalogEntry['params'], conditionals: CatalogEntry['conditionals'] = []): CatalogEntry => ({ evaluator: 'PRICE_MA', concept: 'TREND', description: '', params, conditionals, facts: [] });

const meta: Meta<ParamFormComponent> = {
  title: 'TradeBot/Rule/ParamForm',
  component: ParamFormComponent,
  decorators: [moduleMetadata({ imports: [SharedModule], declarations: [ParamFormComponent, ParamFieldComponent] })],
};
export default meta;
type Story = StoryObj<ParamFormComponent>;

export const Empty: Story = { args: { entry: entry([p({ name: 'period', kind: 'integer', min: 2, max: 200 }), p({ name: 'mode', kind: 'enum', values: ['ABOVE', 'BELOW'] })]), params: {} } };

export const WithErrors: Story = {
  args: { entry: entry([p({ name: 'period', kind: 'integer', min: 2, max: 200, required: true }), p({ name: 'ratio', min: 0.5, max: 10, step: 0.5 })]), params: { ratio: 0.7 }, issues: { period: 'period là bắt buộc' } },
};

export const AllKinds: Story = {
  args: {
    entry: entry(
      [p({ name: 'period', kind: 'integer', min: 2, max: 200 }), p({ name: 'mult', min: 0.5, max: 5, step: 0.1 }), p({ name: 'mode', kind: 'enum', values: ['ABOVE', 'CROSS_ABOVE'] }), p({ name: 'crossMode', kind: 'enum', values: ['CLOSE', 'WICK'] }), p({ name: 'frames', kind: 'enumList', values: ['M15', 'H1', 'H4'] }), p({ name: 'lookbacks', kind: 'integerList', min: 1, max: 50 })],
      [{ whenParam: 'mode', whenIn: ['CROSS_ABOVE'], require: ['crossMode'] }],
    ),
    params: { period: 50, mode: 'CROSS_ABOVE', frames: ['H1'], lookbacks: [5, 10] },
  },
};
