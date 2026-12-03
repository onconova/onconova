import { Component, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import {
    BASE_PATH,
    NeoplasticEntitiesService,
    PatientCase,
    PatientCasesService,
    StagingsService,
} from 'onconova-api-client';

import { AuthService } from 'src/app/core/auth/services/auth.service';
import { CaseManagerComponent } from './case-manager.component';
import { CaseManagerPanelComponent } from './components/case-manager-panel/case-manager-panel.component';

@Component({
    selector: 'onconova-case-manager-panel',
    standalone: true,
    template: '',
})
class CaseManagerPanelStubComponent {
    title = input<any>();
    icon = input<any>();
    caseId = input<any>();
    anonymized = input<any>();
    formComponent = input<any>();
    customEventComponent = input<any>();
    graphChartComponent = input<any>();
    graphViewEnabled = input<any>();
    service = input<any>();
    category = input<any>();
    onCompletionChange = output<boolean>();
}

function buildCase(overrides: Partial<PatientCase> = {}): PatientCase {
    return {
        id: 'case-1',
        pseudoidentifier: 'A.1234.567.89',
        clinicalCenter: '*************',
        clinicalIdentifier: '*************',
        consentStatus: 'valid',
        gender: { code: 'female', system: 'http://hl7.org/fhir/administrative-gender', display: 'Female' },
        dateOfBirth: '*************' as any,
        vitalStatus: 'alive',
        age: '<20' as any,
        ageAtDiagnosis: null,
        overallSurvival: 36,
        dataCompletionRate: 50,
        contributors: [],
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        createdBy: 'tester',
        updatedBy: [],
        description: 'Onconova Patient Case A.1234.567.89',
        anonymized: true,
        ...overrides,
    } as PatientCase;
}

describe('CaseManagerComponent age at diagnosis display', () => {
    let fixture: ComponentFixture<CaseManagerComponent>;
    let patientCasesServiceSpy: jasmine.SpyObj<PatientCasesService>;
    let neoplasticEntitiesServiceSpy: jasmine.SpyObj<NeoplasticEntitiesService>;
    let stagingsServiceSpy: jasmine.SpyObj<StagingsService>;

    function getHeaderStatValue(label: string): string {
        const groups = Array.from(
            fixture.nativeElement.querySelectorAll('.header-stat-group')
        ) as HTMLElement[];
        for (const group of groups) {
            const labels = Array.from(group.querySelectorAll('small.text-muted')) as HTMLElement[];
            for (const el of labels) {
                if (el.textContent?.trim() === label) {
                    const valueEl = el.nextElementSibling as HTMLElement | null;
                    return valueEl?.textContent?.trim() ?? '';
                }
            }
        }
        return '';
    }

    beforeEach(async () => {
        patientCasesServiceSpy = jasmine.createSpyObj('PatientCasesService', ['getPatientCaseById']);
        neoplasticEntitiesServiceSpy = jasmine.createSpyObj('NeoplasticEntitiesService', ['getNeoplasticEntities']);
        stagingsServiceSpy = jasmine.createSpyObj('StagingsService', ['getStagings']);

        neoplasticEntitiesServiceSpy.getNeoplasticEntities.and.returnValue(of({
            count: 1,
            items: [{
                topography: { code: 'C34.9', display: 'Lung' },
                morphology: { code: '8140/3', display: 'Adenocarcinoma' },
            }],
        } as any));
        stagingsServiceSpy.getStagings.and.returnValue(of({ count: 0, items: [] } as any));

        await TestBed.configureTestingModule({
            imports: [CaseManagerComponent],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideNoopAnimations(),
                MessageService,
                { provide: BASE_PATH, useValue: '' },
                { provide: ActivatedRoute, useValue: { snapshot: { data: { caseId: 'case-1' } } } },
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({
                            username: 'tester',
                            canExportData: false,
                            canManageCases: true,
                        }),
                    },
                },
                { provide: PatientCasesService, useValue: patientCasesServiceSpy },
                { provide: NeoplasticEntitiesService, useValue: neoplasticEntitiesServiceSpy },
                { provide: StagingsService, useValue: stagingsServiceSpy },
            ],
        })
            .overrideComponent(CaseManagerComponent, {
                remove: { imports: [CaseManagerPanelComponent] },
                add: { imports: [CaseManagerPanelStubComponent] },
            })
            .compileComponents();
    });

    async function createComponentWithCase(patientCase: PatientCase) {
        patientCasesServiceSpy.getPatientCaseById.and.returnValue(of(patientCase) as any);
        fixture = TestBed.createComponent(CaseManagerComponent);
        fixture.componentRef.setInput('pseudoidentifier', patientCase.pseudoidentifier);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    it('renders a dash instead of "years" when ageAtDiagnosis is null despite non-null overallSurvival', async () => {
        await createComponentWithCase(buildCase({ ageAtDiagnosis: null as any, overallSurvival: 36 }));

        expect(getHeaderStatValue('Age at diagnosis')).toBe('-');
        expect(getHeaderStatValue('Overall survival')).toBe('36 months');
    });

    it('renders the binned ageAtDiagnosis when anonymized', async () => {
        await createComponentWithCase(buildCase({ ageAtDiagnosis: '<20' as any, overallSurvival: 36 }));

        expect(getHeaderStatValue('Age at diagnosis')).toBe('<20 years');
    });

    it('renders 0 years when ageAtDiagnosis is zero in un-anonymized mode', async () => {
        await createComponentWithCase(buildCase({ ageAtDiagnosis: 0, anonymized: false, overallSurvival: 12 }));

        expect(getHeaderStatValue('Age at diagnosis')).toBe('0 years');
    });
});
