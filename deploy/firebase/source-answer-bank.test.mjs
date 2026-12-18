import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankBankQuestions, validateBankDataset } from './practice-bank.js';
import { exportSourceAnswerItem, initialPreparation, formClassification, mergeClassification } from './bank-preparation.mjs';
import { exerciseTaxonomyVersion } from './exercise-types.js';
const base={ id:'one', chapter_id:'physics-12-2', skill:'formula',skill_label:'Đẳng tích',difficulty:'basic',kind:'mcq',
 prompt:'Khí có thể tích không đổi, nhiệt độ tăng đôi?',items:['Tăng hai lần','Giảm','Không đổi','Tăng bốn lần'],answer:'A',explanation:'',
 exercise_type:'physics.gas.isochoric',exercise_status:'verified',taxonomy_version:exerciseTaxonomyVersion,answer_status:'source_unverified',verified:false };
test('source answers are explicitly unverified and rank below checked answers',()=>{
 const [item]=validateBankDataset({version:'mindclock-bank-v1',items:[base]});
 assert.equal(item.verified,false);assert.equal(item.answer_status,'source_unverified');
 const checked={...item,id:'checked',verified:true,answer_status:'verified',active:true};
 assert.deepEqual(rankBankQuestions([{...item,active:true},checked],{...item,target_difficulty:'basic'}).map(x=>x.id),['checked','one']);
 assert.throws(()=>validateBankDataset({version:'mindclock-bank-v1',items:[{...base,answer_status:'verified'}]}));
 assert.throws(()=>validateBankDataset({version:'mindclock-bank-v1',items:[{...base,verified:true}]}));
});
test('source export requires checked classification, clear display and no answer conflict',()=>{
 const row={...base,source_commit:'pinned',source_id:'one',source_path:'Physics/e.json',subject:'Vật lý',question_images:[],missing_images:[],explanation_images:[],review_issues:[]};
 const assignment={...base,id:1,evidence_status:'verified'};
 const state=initialPreparation(row);
 mergeClassification(state,formClassification(row,base.exercise_type,'reviewed-local-rule',[{quote:'thể tích không đổi'}],assignment));
 assert.equal(exportSourceAnswerItem(row,state)?.answer_status,'source_unverified');
 assert.equal(exportSourceAnswerItem(row,{...state,answer:{status:'conflict'}}),null);
 assert.equal(exportSourceAnswerItem(row,{...state,display:{status:'needs_review'}}),null);
});
