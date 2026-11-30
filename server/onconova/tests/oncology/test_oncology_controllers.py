from datetime import date

from django.test import TestCase
from parameterized import parameterized

from onconova.oncology import models, schemas
from onconova.tests import common, factories
from onconova.tests.common import CrudApiControllerTestCase


class TestPatientCaseController(CrudApiControllerTestCase):
    controller_path = "/api/v1/patient-cases"
    FACTORY = factories.PatientCaseFactory
    MODEL = models.PatientCase
    SCHEMA = schemas.PatientCase
    CREATE_SCHEMA = schemas.PatientCaseCreate

    def test_patient_case_list_and_detail_handle_unbinnable_diagnosis_age(self):
        case_negative = factories.PatientCaseFactory.create(
            consent_status="valid",
            vital_status="alive",
            date_of_birth=date(2015, 1, 1),
            date_of_death=None,
        )
        factories.PrimaryNeoplasticEntityFactory.create(
            case=case_negative, assertion_date=date(2009, 1, 1)
        )
        case_zero = factories.PatientCaseFactory.create(
            consent_status="valid",
            vital_status="alive",
            date_of_birth=date(2020, 1, 1),
            date_of_death=None,
        )
        factories.PrimaryNeoplasticEntityFactory.create(
            case=case_zero, assertion_date=date(2020, 6, 1)
        )

        # Sorting ascending by ageAtDiagnosis places the negative-age case first
        list_response = self.call_api_endpoint(
            "GET",
            "?ordering=ageAtDiagnosis&limit=15&offset=0",
            authenticated=True,
            use_https=True,
            access_level=1,
            expected_responses=(200,),
        )
        self.assertEqual(list_response.status_code, 200)
        items = list_response.json()["items"]
        self.assertGreaterEqual(len(items), 2)
        self.assertEqual(items[0]["id"], str(case_negative.id))
        self.assertIsNone(items[0]["ageAtDiagnosis"])
        self.assertEqual(items[0]["age"], "<20")
        self.assertEqual(items[1]["id"], str(case_zero.id))
        self.assertEqual(items[1]["ageAtDiagnosis"], "<20")

        # Single case detail anonymized
        detail_response = self.call_api_endpoint(
            "GET",
            f"/{case_negative.id}",
            authenticated=True,
            use_https=True,
            access_level=1,
            expected_responses=(200,),
        )
        self.assertEqual(detail_response.status_code, 200)
        detail = detail_response.json()
        self.assertIsNone(detail["ageAtDiagnosis"])
        self.assertEqual(detail["age"], "<20")
        self.assertIsNotNone(detail["overallSurvival"])

        # Single case detail un-anonymized enforces permissions and preserves raw age
        self.call_api_endpoint(
            "GET",
            f"/{case_negative.id}?anonymized=false",
            authenticated=True,
            use_https=True,
            access_level=1,
            expected_responses=(403,),
        )
        elevated_detail = self.call_api_endpoint(
            "GET",
            f"/{case_negative.id}?anonymized=false",
            authenticated=True,
            use_https=True,
            access_level=2,
            expected_responses=(200,),
        )
        self.assertEqual(elevated_detail.status_code, 200)
        self.assertEqual(elevated_detail.json()["ageAtDiagnosis"], -6)

        # Zero diagnosis age is anonymized into <20, not left as raw 0
        zero_detail = self.call_api_endpoint(
            "GET",
            f"/{case_zero.id}",
            authenticated=True,
            use_https=True,
            access_level=1,
            expected_responses=(200,),
        )
        self.assertEqual(zero_detail.status_code, 200)
        self.assertEqual(zero_detail.json()["ageAtDiagnosis"], "<20")


class TestNeoplasticEntityController(CrudApiControllerTestCase):
    controller_path = "/api/v1/neoplastic-entities"
    FACTORY = factories.PrimaryNeoplasticEntityFactory
    MODEL = models.NeoplasticEntity
    SCHEMA = schemas.NeoplasticEntity
    CREATE_SCHEMA = schemas.NeoplasticEntityCreate


class TestStagingController(CrudApiControllerTestCase):
    controller_path = "/api/v1/stagings"
    FACTORY = [
        factories.TNMStagingFactory,
        factories.FIGOStagingFactory,
        factories.RaiStagingFactory,
        factories.BreslowDepthFactory,
        factories.BinetStagingFactory,
        factories.ClarkStagingFactory,
        factories.ISSStagingFactory,
        factories.RISSStagingFactory,
        factories.INSSStagingFactory,
        factories.INRGSSStagingFactory,
        factories.GleasonGradeFactory,
        factories.RhabdomyosarcomaClinicalGroupFactory,
        factories.WilmsStageFactory,
    ]
    MODEL = [
        models.TNMStaging,
        models.FIGOStaging,
        models.RaiStaging,            
        models.BreslowDepth,            
        models.BinetStaging,            
        models.ClarkStaging,            
        models.ISSStaging,            
        models.RISSStaging,            
        models.INSSStage,            
        models.INRGSSStage,            
        models.GleasonGrade,            
        models.RhabdomyosarcomaClinicalGroup,            
        models.WilmsStage,    
    ]
    SCHEMA = [
        schemas.TNMStaging,
        schemas.FIGOStaging,
        schemas.RaiStaging,            
        schemas.BreslowDepth,            
        schemas.BinetStaging,            
        schemas.ClarkStaging,            
        schemas.ISSStaging,            
        schemas.RISSStaging,            
        schemas.INSSStage,            
        schemas.INRGSSStage,            
        schemas.GleasonGrade,            
        schemas.RhabdomyosarcomaClinicalGroup,            
        schemas.WilmsStage,  
    ]
    CREATE_SCHEMA = [
        schemas.TNMStagingCreate,
        schemas.FIGOStagingCreate,
        schemas.RaiStagingCreate,            
        schemas.BreslowDepthCreate,            
        schemas.BinetStagingCreate,            
        schemas.ClarkStagingCreate,            
        schemas.ISSStagingCreate,            
        schemas.RISSStagingCreate,            
        schemas.INSSStageCreate,            
        schemas.INRGSSStageCreate,            
        schemas.GleasonGradeCreate,            
        schemas.RhabdomyosarcomaClinicalGroupCreate,            
        schemas.WilmsStageCreate,  
    ]


class TestTumorMarkerController(CrudApiControllerTestCase):
    controller_path = "/api/v1/tumor-markers"
    FACTORY = factories.TumorMarkerTestFactory
    MODEL = models.TumorMarker
    SCHEMA = schemas.TumorMarker
    CREATE_SCHEMA = schemas.TumorMarkerCreate


class TestRiskAssessmentController(CrudApiControllerTestCase):
    controller_path = "/api/v1/risk-assessments"
    FACTORY = factories.RiskAssessmentFactory
    MODEL = models.RiskAssessment
    SCHEMA = schemas.RiskAssessment
    CREATE_SCHEMA = schemas.RiskAssessmentCreate


class TestSystemicTherapyController(CrudApiControllerTestCase):
    controller_path = "/api/v1/systemic-therapies"
    FACTORY = factories.SystemicTherapyFactory
    MODEL = models.SystemicTherapy
    SCHEMA = schemas.SystemicTherapy
    CREATE_SCHEMA = schemas.SystemicTherapyCreate


class TestSystemicTherapyMedicationController(CrudApiControllerTestCase):
    controller_path = "/api/v1/systemic-therapies"
    FACTORY = factories.SystemicTherapyMedicationFactory
    MODEL = models.SystemicTherapyMedication
    SCHEMA = schemas.SystemicTherapyMedication
    CREATE_SCHEMA = schemas.SystemicTherapyMedicationCreate

    def get_route_url(self, instance):
        return f"/{instance.systemic_therapy.id}/medications"

    def get_route_url_with_id(self, instance):
        return f"/{instance.systemic_therapy.id}/medications/{instance.id}"

    def get_route_url_history(self, instance):
        return (
            f"/{instance.systemic_therapy.id}/medications/{instance.id}/history/events"
        )

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.systemic_therapy.id}/medications/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.systemic_therapy.id}/medications/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestSurgeryController(CrudApiControllerTestCase):
    controller_path = "/api/v1/surgeries"
    FACTORY = factories.SurgeryFactory
    MODEL = models.Surgery
    SCHEMA = schemas.Surgery
    CREATE_SCHEMA = schemas.SurgeryCreate


class TestRadiotherapyController(CrudApiControllerTestCase):
    controller_path = "/api/v1/radiotherapies"
    FACTORY = factories.RadiotherapyFactory
    MODEL = models.Radiotherapy
    SCHEMA = schemas.Radiotherapy
    CREATE_SCHEMA = schemas.RadiotherapyCreate


class TestRadiotherapyDosageController(CrudApiControllerTestCase):
    controller_path = "/api/v1/radiotherapies"
    FACTORY = factories.RadiotherapyDosageFactory
    MODEL = models.RadiotherapyDosage
    SCHEMA = schemas.RadiotherapyDosage
    CREATE_SCHEMA = schemas.RadiotherapyDosageCreate

    def get_route_url(self, instance):
        return f"/{instance.radiotherapy.id}/dosages"

    def get_route_url_with_id(self, instance):
        return f"/{instance.radiotherapy.id}/dosages/{instance.id}"

    def get_route_url_history(self, instance):
        return f"/{instance.radiotherapy.id}/dosages/{instance.id}/history/events"

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.radiotherapy.id}/dosages/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.radiotherapy.id}/dosages/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestRadiotherapySettingController(CrudApiControllerTestCase):
    controller_path = "/api/v1/radiotherapies"
    FACTORY = factories.RadiotherapySettingFactory
    MODEL = models.RadiotherapySetting
    SCHEMA = schemas.RadiotherapySetting
    CREATE_SCHEMA = schemas.RadiotherapySettingCreate

    def get_route_url(self, instance):
        return f"/{instance.radiotherapy.id}/settings"

    def get_route_url_with_id(self, instance):
        return f"/{instance.radiotherapy.id}/settings/{instance.id}"

    def get_route_url_history(self, instance):
        return f"/{instance.radiotherapy.id}/settings/{instance.id}/history/events"

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.radiotherapy.id}/settings/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.radiotherapy.id}/settings/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestTreatmentResponseController(CrudApiControllerTestCase):
    controller_path = "/api/v1/treatment-responses"
    FACTORY = factories.TreatmentResponseFactory
    MODEL = models.TreatmentResponse
    SCHEMA = schemas.TreatmentResponse
    CREATE_SCHEMA = schemas.TreatmentResponseCreate


class TestAdverseEventController(CrudApiControllerTestCase):
    controller_path = "/api/v1/adverse-events"
    FACTORY = factories.AdverseEventFactory
    MODEL = models.AdverseEvent
    SCHEMA = schemas.AdverseEvent
    CREATE_SCHEMA = schemas.AdverseEventCreate


class TestAdverseEventSuspectedCauseController(CrudApiControllerTestCase):
    controller_path = "/api/v1/adverse-events"
    FACTORY = factories.AdverseEventSuspectedCauseFactory
    MODEL = models.AdverseEventSuspectedCause
    SCHEMA = schemas.AdverseEventSuspectedCause
    CREATE_SCHEMA = schemas.AdverseEventSuspectedCauseCreate

    def get_route_url(self, instance):
        return f"/{instance.adverse_event.id}/suspected-causes"

    def get_route_url_with_id(self, instance):
        return f"/{instance.adverse_event.id}/suspected-causes/{instance.id}"

    def get_route_url_history(self, instance):
        return f"/{instance.adverse_event.id}/suspected-causes/{instance.id}/history/events"

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.adverse_event.id}/suspected-causes/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.adverse_event.id}/suspected-causes/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestAdverseEventMitigationController(CrudApiControllerTestCase):
    controller_path = "/api/v1/adverse-events"
    FACTORY = factories.AdverseEventMitigationFactory
    MODEL = models.AdverseEventMitigation
    SCHEMA = schemas.AdverseEventMitigation
    CREATE_SCHEMA = schemas.AdverseEventMitigationCreate

    def get_route_url(self, instance):
        return f"/{instance.adverse_event.id}/mitigations"

    def get_route_url_with_id(self, instance):
        return f"/{instance.adverse_event.id}/mitigations/{instance.id}"

    def get_route_url_history(self, instance):
        return f"/{instance.adverse_event.id}/mitigations/{instance.id}/history/events"

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.adverse_event.id}/mitigations/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.adverse_event.id}/mitigations/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestGenomicVariantController(CrudApiControllerTestCase):
    controller_path = "/api/v1/genomic-variants"
    FACTORY = factories.GenomicVariantFactory
    MODEL = models.GenomicVariant
    SCHEMA = schemas.GenomicVariant
    CREATE_SCHEMA = schemas.GenomicVariantCreate

    @parameterized.expand(common.ApiControllerTestMixin.get_scenarios)
    def test_get_gene_panels(self, scenario, config):
        self.controller_path = "/api/v1/autocomplete"
        factories.GenomicVariantFactory.create_batch(20)
        response = self.call_api_endpoint("GET", f"/gene-panels", **config)
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            self.assertEqual(
                response.json(),
                list(
                    models.GenomicVariant.objects.values_list(
                        "gene_panel", flat=True
                    ).distinct()
                ),
            )


class TestTumorBoardController(CrudApiControllerTestCase):
    controller_path = "/api/v1/tumor-boards"
    FACTORY = [
        factories.TumorBoardFactory,
        factories.MolecularTumorBoardFactory,
    ]
    MODEL = [
        models.UnspecifiedTumorBoard,
        models.MolecularTumorBoard,
    ]
    SCHEMA = [
        schemas.UnspecifiedTumorBoard,
        schemas.MolecularTumorBoard,
    ]
    CREATE_SCHEMA = [
        schemas.UnspecifiedTumorBoardCreate,
        schemas.MolecularTumorBoardCreate,
    ]


class TestMolecularTherapeuticRecommendationController(CrudApiControllerTestCase):
    controller_path = "/api/v1/molecular-tumor-boards"
    FACTORY = factories.MolecularTherapeuticRecommendationFactory
    MODEL = models.MolecularTherapeuticRecommendation
    SCHEMA = schemas.MolecularTherapeuticRecommendation
    CREATE_SCHEMA = schemas.MolecularTherapeuticRecommendationCreate

    def get_route_url(self, instance):
        return f"/{instance.molecular_tumor_board.id}/therapeutic-recommendations"

    def get_route_url_with_id(self, instance):
        return f"/{instance.molecular_tumor_board.id}/therapeutic-recommendations/{instance.id}"

    def get_route_url_history(self, instance):
        return f"/{instance.molecular_tumor_board.id}/therapeutic-recommendations/{instance.id}/history/events"

    def get_route_url_history_with_id(self, instance, event):
        return f"/{instance.molecular_tumor_board.id}/therapeutic-recommendations/{instance.id}/history/events/{event.pgh_id}"

    def get_route_url_history_revert(self, instance, event):
        return f"/{instance.molecular_tumor_board.id}/therapeutic-recommendations/{instance.id}/history/events/{event.pgh_id}/reversion"


class TestTherapyLineController(CrudApiControllerTestCase):
    controller_path = "/api/v1/therapy-lines"
    FACTORY = factories.TherapyLineFactory
    MODEL = models.TherapyLine
    SCHEMA = schemas.TherapyLine
    CREATE_SCHEMA = schemas.TherapyLineCreate


class TestPerformanceStatusController(CrudApiControllerTestCase):
    controller_path = "/api/v1/performance-status"
    FACTORY = factories.PerformanceStatusFactory
    MODEL = models.PerformanceStatus
    SCHEMA = schemas.PerformanceStatus
    CREATE_SCHEMA = schemas.PerformanceStatusCreate


class TestLifestyleController(CrudApiControllerTestCase):
    controller_path = "/api/v1/lifestyles"
    FACTORY = factories.LifestyleFactory
    MODEL = models.Lifestyle
    SCHEMA = schemas.Lifestyle
    CREATE_SCHEMA = schemas.LifestyleCreate


class TestFamilyHistoryController(CrudApiControllerTestCase):
    controller_path = "/api/v1/family-histories"
    FACTORY = factories.FamilyHistoryFactory
    MODEL = models.FamilyHistory
    SCHEMA = schemas.FamilyHistory
    CREATE_SCHEMA = schemas.FamilyHistoryCreate


class TestVitalsController(CrudApiControllerTestCase):
    controller_path = "/api/v1/vitals"
    FACTORY = factories.VitalsFactory
    MODEL = models.Vitals
    SCHEMA = schemas.Vitals
    CREATE_SCHEMA = schemas.VitalsCreate


class TestComorbiditiesAssessmentController(CrudApiControllerTestCase):
    controller_path = "/api/v1/comorbidities-assessments"
    FACTORY = factories.ComorbiditiesAssessmentFactory
    MODEL = models.ComorbiditiesAssessment
    SCHEMA = schemas.ComorbiditiesAssessment
    CREATE_SCHEMA = schemas.ComorbiditiesAssessmentCreate

    @parameterized.expand(common.ApiControllerTestMixin.get_scenarios)
    def test_get_all_comorbidities_panels(self, scenario, config):
        response = self.call_api_endpoint("GET", "/meta/panels", **config)
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)

    @parameterized.expand(common.ApiControllerTestMixin.get_scenarios)
    def test_get_comorbidities_panel_by_name(self, scenario, config):
        panel = "Charlson"
        response = self.call_api_endpoint("GET", f"/meta/panels/{panel}", **config)
        if scenario == "HTTPS Authenticated":
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["name"], panel)
            self.assertEqual(len(response.json()["categories"]), 16)


class TestGenomicSignatureController(CrudApiControllerTestCase):
    controller_path = "/api/v1/genomic-signatures"
    FACTORY = [
        factories.TumorMutationalBurdenFactory,
        factories.LossOfHeterozygosityFactory,
        factories.MicrosatelliteInstabilityFactory,
        factories.HomologousRecombinationDeficiencyFactory,
        factories.TumorNeoantigenBurdenFactory,
        factories.AneuploidScoreFactory,
    ]
    MODEL = [
        models.TumorMutationalBurden,
        models.LossOfHeterozygosity,
        models.MicrosatelliteInstability,
        models.HomologousRecombinationDeficiency,
        models.TumorNeoantigenBurden,
        models.AneuploidScore,
    ]
    SCHEMA = [
        schemas.TumorMutationalBurden,
        schemas.LossOfHeterozygosity,
        schemas.MicrosatelliteInstability,
        schemas.HomologousRecombinationDeficiency,
        schemas.TumorNeoantigenBurden,
        schemas.AneuploidScore,
    ]
    CREATE_SCHEMA = [
        schemas.TumorMutationalBurdenCreate,
        schemas.LossOfHeterozygosityCreate,
        schemas.MicrosatelliteInstabilityCreate,
        schemas.HomologousRecombinationDeficiencyCreate,
        schemas.TumorNeoantigenBurdenCreate,
        schemas.AneuploidScoreCreate,
    ]
