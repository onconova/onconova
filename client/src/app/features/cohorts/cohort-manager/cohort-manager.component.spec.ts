import { Component, forwardRef, input, output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import {
    AccessRoles,
    Cohort,
    CohortsService,
    CohortTraits,
    PatientCase,
    ProjectsService,
} from 'onconova-api-client';

import { AuthService } from 'src/app/core/auth/services/auth.service';
import { UserBadgeComponent } from 'src/app/shared/components/user-badge/user-badge.component';
import { CaseSearchItemCardComponent } from '../../cases/case-search/components/case-search-item/case-search-item.component';
import { CohortBuilderComponent } from './cohort-manager.component';
import { CohortContributorsComponent } from './components/cohort-contributors.component';
import { CohortGraphsComponent } from './components/cohort-graphs/cohort-graphs.component';
import { CohortQueryBuilderComponent } from './components/cohort-query-builder/cohort-query-builder.component';
import { DatasetComposerComponent } from './components/dataset-composer/dataset-composer.component';

@Component({ selector: 'onconova-cohort-graphs', standalone: true, template: '' })
class CohortGraphsStubComponent {
    cohort = input<any>();
    traits = input<any>();
    loading = input<any>();
}

@Component({ selector: 'onconova-cohort-contributors', standalone: true, template: '' })
class CohortContributorsStubComponent {
    cohort = input<any>();
    loading = input<any>();
}

@Component({ selector: 'onconova-dataset-composer', standalone: true, template: '' })
class DatasetComposerStubComponent {
    cohort = input<any>();
    loading = input<any>();
}

@Component({ selector: 'onconova-user-badge', standalone: true, template: '' })
class UserBadgeStubComponent {
    username = input<any>();
    showName = input<any>();
}

@Component({
    selector: 'onconova-case-search-item, [onconova-case-search-item]',
    standalone: true,
    template: '<div class="stub-case-item">{{ case()?.pseudoidentifier }}</div>',
})
class CaseSearchItemStubComponent {
    case = input<PatientCase>();
    layout = input<any>();
    onDelete = output<any>();
}

@Component({
    selector: 'onconova-cohort-query-builder',
    standalone: true,
    template: '',
    providers: [{
        provide: NG_VALUE_ACCESSOR,
        useExisting: forwardRef(() => CohortQueryBuilderStubComponent),
        multi: true,
    }],
})
class CohortQueryBuilderStubComponent implements ControlValueAccessor {
    allowEmptyDefault = input<any>();
    disabled = input<any>();
    writeValue(): void {}
    registerOnChange(): void {}
    registerOnTouched(): void {}
}

describe('CohortBuilderComponent cohort cases view', () => {
    let fixture: ComponentFixture<CohortBuilderComponent>;
    let component: CohortBuilderComponent;
    let cohortsServiceSpy: jasmine.SpyObj<CohortsService>;
    let projectsServiceSpy: jasmine.SpyObj<ProjectsService>;

    const cohortFixture: Cohort = {
        id: 'cohort-1',
        name: 'Test Cohort',
        population: 2,
        projectId: null,
        includeCriteria: null,
        excludeCriteria: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: null,
        createdBy: 'tester',
        updatedBy: [],
        description: 'Test Cohort (2 cases)',
    } as unknown as Cohort;

    const traitsFixture: CohortTraits = {
        age: { median: 45, interQuartalRange: [20, 65] },
        dataCompletion: { median: 50, interQuartalRange: [40, 60] },
        overallSurvival: { median: 24, interQuartalRange: [12, 36] },
        genders: [{ category: 'Female', counts: 2, percentage: 100 }],
        neoplasticSites: [{ category: 'Lung', counts: 2, percentage: 100 }],
        therapyLines: [],
        consentStatus: [{ category: 'valid', counts: 2, percentage: 100 }],
    };

    beforeEach(async () => {
        cohortsServiceSpy = jasmine.createSpyObj('CohortsService', [
            'getCohortById',
            'getCohortCases',
            'getCohortTraitsStatistics',
            'getAllCohortHistoryEvents',
            'updateCohort',
        ]);
        projectsServiceSpy = jasmine.createSpyObj('ProjectsService', ['getProjectById']);

        cohortsServiceSpy.getCohortById.and.returnValue(of(cohortFixture) as any);
        cohortsServiceSpy.getCohortTraitsStatistics.and.returnValue(of(traitsFixture) as any);
        cohortsServiceSpy.getAllCohortHistoryEvents.and.returnValue(of({ count: 0, items: [] } as any));

        await TestBed.configureTestingModule({
            imports: [CohortBuilderComponent],
            providers: [
                provideNoopAnimations(),
                MessageService,
                { provide: CohortsService, useValue: cohortsServiceSpy },
                { provide: ProjectsService, useValue: projectsServiceSpy },
                {
                    provide: AuthService,
                    useValue: {
                        user: signal({
                            username: 'tester',
                            role: AccessRoles.Member,
                            canManageCases: false,
                        }),
                    },
                },
            ],
        })
            .overrideComponent(CohortBuilderComponent, {
                remove: {
                    imports: [
                        CohortGraphsComponent,
                        CohortContributorsComponent,
                        CohortQueryBuilderComponent,
                        CaseSearchItemCardComponent,
                        DatasetComposerComponent,
                        UserBadgeComponent,
                    ],
                },
                add: {
                    imports: [
                        CohortGraphsStubComponent,
                        CohortContributorsStubComponent,
                        CohortQueryBuilderStubComponent,
                        CaseSearchItemStubComponent,
                        DatasetComposerStubComponent,
                        UserBadgeStubComponent,
                    ],
                },
            })
            .compileComponents();
    });

    afterEach(() => {
        fixture?.destroy();
    });

    it('renders cohort cases including a case with null ageAtDiagnosis', async () => {
        cohortsServiceSpy.getCohortCases.and.returnValue(of({
            count: 2,
            items: [
                { id: 'c1', pseudoidentifier: 'A.1234.567.89', age: '<20', ageAtDiagnosis: null, consentStatus: 'valid' },
                { id: 'c2', pseudoidentifier: 'B.2345.678.90', age: '45-49', ageAtDiagnosis: '45-49', consentStatus: 'valid' },
            ],
        }) as any);

        fixture = TestBed.createComponent(CohortBuilderComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('cohortId', 'cohort-1');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const items = Array.from(fixture.nativeElement.querySelectorAll('.stub-case-item'))
            .map((el: any) => el.textContent.trim());
        expect(items).toEqual(['A.1234.567.89', 'B.2345.678.90']);
    });

    it('shows an error message with Retry instead of "No results found" when loading cohort cases fails', async () => {
        cohortsServiceSpy.getCohortCases.and.returnValue(throwError(() => ({ status: 500 })));

        fixture = TestBed.createComponent(CohortBuilderComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('cohortId', 'cohort-1');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('An error occurred while loading the cohort cases.');
        expect(text).toContain('Retry');
        expect(text).not.toContain('No results found');
    });

    it('renders cases in list layout and shows error with Retry if list reload fails', async () => {
        let shouldFail = false;
        cohortsServiceSpy.getCohortCases.and.callFake((() => {
            if (shouldFail) {
                return throwError(() => ({ status: 500 }));
            }
            return of({
                count: 1,
                items: [
                    { id: 'c1', pseudoidentifier: 'A.1234.567.89', age: '<20', ageAtDiagnosis: null, consentStatus: 'valid' },
                ],
            });
        }) as any);

        fixture = TestBed.createComponent(CohortBuilderComponent);
        component = fixture.componentInstance;
        (component.casesLayout as any).set('list');
        fixture.componentRef.setInput('cohortId', 'cohort-1');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('A.1234.567.89');

        shouldFail = true;
        component.cohortCases.reload();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('An error occurred while loading the cohort cases.');
        expect(text).toContain('Retry');
    });
});
