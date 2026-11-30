from datetime import date

from django.test import TestCase
from parameterized import parameterized

import onconova.research.schemas.analysis as schemas
from onconova.terminology.models import AntineoplasticAgent
from onconova.tests import factories
from onconova.tests.common import (
    GET_HTTP_SCENARIOS,
    HTTP_SCENARIOS,
    ApiControllerTestMixin,
)


class TestCohortAnalysisController(ApiControllerTestMixin, TestCase):
    controller_path = "/api/v1/cohorts"

    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.cohort = factories.CohortFactory.create()
        for n in range(10):
            AntineoplasticAgent.objects.get_or_create(
                code=f"drug{n}",
                display=f"drug{n}",
                therapy_category=AntineoplasticAgent.TherapyCategory.IMMUNOTHERAPY,
            )
        cls.cohort.cases.set([factories.fake_complete_case() for _ in range(20)])

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_property_distribution(self, scenario, config):
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET",
            f"/{self.cohort.id}/analysis/distribution?property=age",
            **config,
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.Distribution.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_overall_survival_curve(self, scenario, config):
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET", f"/{self.cohort.id}/analysis/overall-survical/kaplan-meier", **config
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.KaplanMeierCurve.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )
            self.assertGreater(len(result.probabilities), 0)
            self.assertGreater(len(result.months), 0)
            self.assertGreater(len(result.lowerConfidenceBand), 0)
            self.assertGreater(len(result.upperConfidenceBand), 0)

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_line_progression_free_survival_curve(self, scenario, config):
        therapyLine = "PLoT1"
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET",
            f"/{self.cohort.id}/analysis/{therapyLine}/progression-free-survival/kaplan-meier",
            **config,
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.KaplanMeierCurve.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )
            self.assertGreater(len(result.probabilities), 0)
            self.assertGreater(len(result.months), 0)
            self.assertGreater(len(result.lowerConfidenceBand), 0)
            self.assertGreater(len(result.upperConfidenceBand), 0)

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_oncoplot_dataset(self, scenario, config):
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET",
            f"/{self.cohort.id}/analysis/oncoplot",
            **config,
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.OncoplotDataset.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )
            self.assertGreater(len(result.genes), 0)
            self.assertGreater(len(result.cases), 0)
            self.assertGreater(len(result.variants), 0)

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_line_progression_free_survival_by_categories(
        self, scenario, config
    ):
        therapyLine = "PLoT1"
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET",
            f"/{self.cohort.id}/analysis/{therapyLine}/progression-free-survivals/categories?categorization=therapies",
            **config,
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.CategorizedSurvivals.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )
            self.assertIn("Others", result.survivals)

    @parameterized.expand(GET_HTTP_SCENARIOS)
    def test_get_cohort_line_property_distribution(self, scenario, config):
        therapyLine = "PLoT1"
        # Call the API endpoint
        response = self.call_api_endpoint(
            "GET",
            f"/{self.cohort.id}/analysis/{therapyLine}/distribution?property=responses",
            **config,
        )
        # Assert response content
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            result = schemas.Distribution.model_validate(response.json())

            self.assertNotEqual(len(result.metadata.cohortId), self.cohort.id)
            self.assertNotEqual(
                result.metadata.cohortPopulation, self.cohort.cases.count()
            )

    def test_get_cohort_age_at_diagnosis_distribution_with_unbinnable_diagnosis_age(self):
        cohort = factories.CohortFactory.create()
        case_unbinnable = factories.PatientCaseFactory.create(
            consent_status="valid",
            vital_status="alive",
            date_of_birth=date(2015, 1, 1),
            date_of_death=None,
        )
        factories.PrimaryNeoplasticEntityFactory.create(
            case=case_unbinnable, assertion_date=date(2009, 1, 1)
        )
        case_valid = factories.PatientCaseFactory.create(
            consent_status="valid",
            vital_status="alive",
            date_of_birth=date(1975, 1, 1),
            date_of_death=None,
        )
        factories.PrimaryNeoplasticEntityFactory.create(
            case=case_valid, assertion_date=date(2020, 6, 1)
        )
        cohort.cases.set([case_unbinnable, case_valid])

        response = self.call_api_endpoint(
            "GET",
            f"/{cohort.id}/analysis/distribution?property=ageAtDiagnosis",
            authenticated=True,
            use_https=True,
            access_level=1,
            expected_responses=(200,),
        )
        self.assertEqual(response.status_code, 200)
        result = schemas.Distribution.model_validate(response.json())
        counts_by_category = {item.category: item.counts for item in result.items}
        self.assertEqual(counts_by_category.get("45-49"), 1)
        self.assertEqual(counts_by_category.get("None"), 1)
        self.assertEqual(result.metadata.cohortPopulation, 2)
