import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResourceRef, signal } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import {
    Cohort,
    CohortTraits,
    DataAnalysisService,
    Distribution,
} from 'onconova-api-client';
import { LayoutService } from 'src/app/core/layout/app.layout.service';
import { CohortGraphsComponent } from './cohort-graphs.component';

function buildCohort(): Cohort {
    return {
        id: 'cohort-1',
        name: 'Diagnosis Age Cohort',
        population: 2,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: undefined,
        createdBy: 'tester',
        updatedBy: [],
        description: 'Diagnosis Age Cohort (2 cases)',
    } as unknown as Cohort;
}

function buildTraitsRef(): ResourceRef<CohortTraits | undefined> {
    return {
        value: signal<CohortTraits | undefined>({
            age: { median: 45, interQuartalRange: [20, 60] },
            dataCompletion: { median: 50, interQuartalRange: [40, 60] },
            overallSurvival: { median: 24, interQuartalRange: [12, 36] },
            genders: [{ category: 'Female', counts: 2, percentage: 100 }],
            neoplasticSites: [{ category: 'Lung', counts: 2, percentage: 100 }],
            therapyLines: [{ category: 'CLoT1', counts: 1, percentage: 50 }],
            consentStatus: [{ category: 'valid', counts: 2, percentage: 100 }],
        }),
        isLoading: signal(false),
        error: signal(undefined),
        hasValue: () => true,
        status: signal(4 as any),
        reload: () => true,
        destroy: () => {},
    } as unknown as ResourceRef<CohortTraits | undefined>;
}

describe('CohortGraphsComponent', () => {
    let fixture: ComponentFixture<CohortGraphsComponent>;
    let component: CohortGraphsComponent;
    let analysisServiceSpy: jasmine.SpyObj<DataAnalysisService>;

    const mockLayoutService = {
        config: {
            darkMode: signal(false),
            theme: signal('light'),
        },
    };

    beforeEach(async () => {
        analysisServiceSpy = jasmine.createSpyObj('DataAnalysisService', [
            'getCohortOverallSurvivalCurve',
            'getCohortOncoplot',
            'getCohortPropertyDistribution',
            'getCohortLineProgressionFreeSurvivalsByCategories',
            'getCohortLineProgressionFreeSurvivalCurve',
            'getCohortLinePropertyDistribution',
        ]);

        analysisServiceSpy.getCohortOverallSurvivalCurve.and.returnValue(of({
            months: [0, 1],
            probabilities: [1, 0.5],
            lowerConfidenceBand: [1, 0.2],
            upperConfidenceBand: [1, 0.8],
        } as any));
        analysisServiceSpy.getCohortOncoplot.and.returnValue(of({
            genes: [],
            cases: [],
            variants: [],
        } as any));
        analysisServiceSpy.getCohortLineProgressionFreeSurvivalsByCategories.and.returnValue(
            of({ survivals: {} } as any)
        );
        analysisServiceSpy.getCohortLineProgressionFreeSurvivalCurve.and.returnValue(of({
            months: [0],
            probabilities: [1],
            lowerConfidenceBand: [1],
            upperConfidenceBand: [1],
        } as any));
        analysisServiceSpy.getCohortLinePropertyDistribution.and.returnValue(of({ items: [] } as any));

        await TestBed.configureTestingModule({
            imports: [CohortGraphsComponent],
            providers: [
                provideNoopAnimations(),
                { provide: DataAnalysisService, useValue: analysisServiceSpy },
                { provide: LayoutService, useValue: mockLayoutService },
            ],
        }).compileComponents();
    });

    afterEach(() => {
        fixture?.destroy();
    });

    it('displays a warning message when ageAtDiagnosis distribution fails to load', async () => {
        analysisServiceSpy.getCohortPropertyDistribution.and.callFake(((params: any) => {
            if (params.property === 'ageAtDiagnosis') {
                return throwError(() => ({ status: 500 }));
            }
            return of({
                items: [{ category: '<20', counts: 2, percentage: 100 }],
            } as Distribution);
        }) as any);

        fixture = TestBed.createComponent(CohortGraphsComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('cohort', buildCohort());
        fixture.componentRef.setInput('traits', buildTraitsRef());
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(fixture.nativeElement.textContent).toContain('Unable to load age at diagnosis distribution.');
    });

    it('renders ageAtDiagnosis distribution with unbinned None values and does not refetch demographics when therapy line changes', async () => {
        analysisServiceSpy.getCohortPropertyDistribution.and.callFake(((params: any) => {
            if (params.property === 'ageAtDiagnosis') {
                return of({
                    items: [
                        { category: 'None', counts: 1, percentage: 50 },
                        { category: '<20', counts: 1, percentage: 50 },
                    ],
                } as Distribution);
            }
            return of({
                items: [{ category: '<20', counts: 2, percentage: 100 }],
            } as Distribution);
        }) as any);

        fixture = TestBed.createComponent(CohortGraphsComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('cohort', buildCohort());
        fixture.componentRef.setInput('traits', buildTraitsRef());
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        const initialCallCount = analysisServiceSpy.getCohortPropertyDistribution.calls.count();
        expect(initialCallCount).toBe(5);
        expect(fixture.nativeElement.textContent).not.toContain('Unable to load age at diagnosis distribution.');

        component.selectedTherapyLine.set('PLoT1');
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(analysisServiceSpy.getCohortPropertyDistribution.calls.count()).toBe(initialCallCount);
    });
});
