import assert from 'node:assert/strict';
import test from 'node:test';
import { createFormulaDraft, previewResults, type FormulaPreview } from '../../../resources/js/components/views/table/formulaPreview.ts';
import type { CollectionEntry, CollectionProperty, PropertyValue } from '../../../resources/js/components/views/table/types.ts';

function number(id: number, value: number | null): PropertyValue {
    return { property_id: id, value_number: value, value_boolean: null, value_date: null, value_text: null, options: [] };
}
const row: CollectionEntry = {id: 1, title: '', outgoing_relations: [], property_values: [number(1,3), number(2,7)]};
function formula(id:number, instructions: FormulaPreview['instructions'], inputs = [1]): CollectionProperty {
    return {id, name:'', type:'formula', options:[], formula:{expression:'',preview:{inputs,instructions}}};
}
const prop: FormulaPreview['instructions'] = ['prop', 1, 'number'];

test('only dependent cells preview edited values, preserving zero and skipping missing inputs', () => {
    const properties = [
        formula(3, ['if', ['has_value', 1, 'number'], ['avg', ['*', prop, 2], 4], 0]),
        formula(4, ['/', ['prop', 2, 'number'], prop], [1,2]),
        formula(5, ['prop', 2, 'number'], [2]),
        formula(6, ['median', 0, prop, 5, 6]),
    ];
    const preview = (value: number | null) => previewResults(row, properties, number(1,value));
    assert.deepEqual(preview(2), {3:{value:4,error:null},4:{value:3.5,error:null},6:{value:3.5,error:null}});
    assert.equal(preview(null)[3].value, 0);
    assert.equal(preview(0)[3].value, 2);
    assert.equal(preview(0)[4].value, null);
    assert.equal(row.property_values[0].value_number, 3);
});

test('a draft is isolated to one row and discarded when editing ends', () => {
    const draft = createFormulaDraft();
    draft.update(row, [formula(3, ['if', ['>', prop, 10], 'large', 'small'])], number(1, 12));
    assert.equal(draft.read(1,3)?.value, 'large');
    assert.equal(draft.read(2,3), undefined);
    draft.clear();
    assert.equal(draft.read(1,3), undefined);
});

test('repeatable aggregates use unsaved rows, computed fields and valid measurements including zero', () => {
    const volume = {property_id:1, expression:'volume', computed:{volume:['*','weight','reps'] as ['*',string,string]}};
    const properties = [
        formula(3,{aggregate:'row_count',property_id:1}),
        ...(['row_sum','row_avg','row_min','row_max'] as const).map((aggregate,i)=>formula(4+i,{aggregate,...volume})),
        formula(8,{aggregate:'row_avg',property_id:1,expression:['/','weight','reps'],computed:{}}),
        formula(9,['has_value',1,'repeater']),
    ];
    const values = (rows:Record<string,number>[])=>Object.values(previewResults(row,properties,{property_id:1,rows})).map(r=>r.value);
    assert.deepEqual(values([{weight:5,reps:2},{weight:20,reps:0},{weight:6}]),[3,10,5,0,10,2.5,true]);
    assert.deepEqual(values([]),[0,0,null,null,null,null,false]);
});

test('editing a scalar reuses the saved repeatable rows in mixed formulas',()=>{
    const entry = {...row, property_values:[{...number(2,null),value_text:'[{"weight":3},{"weight":5}]'}]};
    const properties = [formula(3,['*',prop,{aggregate:'row_sum',property_id:2,expression:'weight',computed:{}}],[1,2])];
    assert.equal(previewResults(entry,properties,number(1,4))[3].value,32);
});
