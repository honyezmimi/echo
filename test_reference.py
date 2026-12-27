import json
import subprocess
import unittest

from reference import scores


class ModelParity(unittest.TestCase):
    def test_browser_matches_sklearn(self):
        script = """
        const log = require('fs').readFileSync('docs/approvals.csv','utf8');
        const {cases} = require('./docs/engine').mine(log);
        console.log(JSON.stringify(Object.fromEntries(cases.map(c => [c.id,c.base]))));
        """
        actual = json.loads(subprocess.check_output(["node", "-e", script]))
        expected = scores()
        self.assertEqual(actual.keys(), expected.keys())
        for key in expected:
            self.assertAlmostEqual(expected[key], actual[key], places=7, msg=key)
