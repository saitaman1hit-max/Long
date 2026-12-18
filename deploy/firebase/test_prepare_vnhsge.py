import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('prepare_vnhsge', Path(__file__).with_name('prepare-vnhsge.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class VnhsgePreparationTests(unittest.TestCase):
    def test_split_inline_or_multiline_without_losing_reading_passage(self):
        for separator in ['\n', '\t', ' ']:
            question = 'Read this complete passage.\nQuestion 1: What?' + separator + separator.join(['A. One', 'B. Two', 'C. Three', 'D. Four'])
            prompt, choices = module.split_choices(question)
            self.assertIn('complete passage', prompt)
            self.assertEqual(choices, ['One', 'Two', 'Three', 'Four'])

    def test_missing_or_ambiguous_labels_are_never_reconstructed(self):
        for text in ['Q\nA. One\nB. Two\nD. Four', 'Q\nA. One\nB. Two\nB. Three\nD. Four',
                     'Q\nA. Same\nB. Same\nC. Third\nD. Fourth']:
            self.assertIsNone(module.split_choices(text))

    def test_current_and_legacy_schemas_have_same_unverified_staging(self):
        path = module.PREFIX + 'eval/Mathematics/exam.json'
        q = 'Câu 1. Số phức?\nA. One\nB. Two\nC. Three\nD. Four'
        current = module.stage_question({'ID': '1', 'Question': q, 'Choice': 'B', 'Explanation': 'Source explanation'}, path, 'snapshot', {})
        legacy = module.stage_question({'ID': '1', 'Q': q, 'C': 'B', 'E': 'Source explanation'}, path, 'snapshot', {})
        self.assertEqual(current, legacy)
        self.assertFalse(current['verified'])
        self.assertEqual(current['chapter_id'], '')
        self.assertEqual(current['grade_level'], '')
        self.assertEqual(current['answer'], 'B')
        self.assertIn('curriculum_review_required', current['review_issues'])

    def test_images_must_exist_and_cannot_escape_source_directory(self):
        path = module.PREFIX + 'train/Physics/exam.json'
        image = module.PREFIX + 'train/Physics/exam/image001.png'
        found, missing = module.image_refs('exam/image001.png, ../outside.png, https://example.com/x.png, missing.png', path, {image: {}})
        self.assertEqual(found, [image])
        self.assertEqual(len(missing), 3)

    def test_missing_explanation_limits_and_latex_are_flagged_without_truncating(self):
        path = module.PREFIX + 'train/English/exam.json'
        q = 'Passage ' + 'x' * 2100 + '\nA. \\underline{th}at\nB. Two\nC. Three\nD. Four'
        row = module.stage_question({'ID': '1', 'Q': q, 'C': 'C'}, path, 'snapshot', {})
        self.assertIn('missing_explanation', row['review_issues'])
        self.assertIn('exceeds_current_text_limits', row['review_issues'])
        self.assertIn('math_or_formatting_render_required', row['review_issues'])
        self.assertGreater(len(row['prompt']), 2000)
        self.assertEqual(row['raw_question'], q)


if __name__ == '__main__':
    unittest.main()
