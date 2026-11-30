import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { CohortTraitCounts } from 'onconova-api-client';
import { LayoutService } from 'src/app/core/layout/app.layout.service';
import {
    DistributionGraphComponent,
    formatDistributionCategory,
    isUnknownDistributionCategory,
    normalizeDistributionEntries,
} from './distribution-graph.component';

describe('DistributionGraphComponent helpers', () => {
    it('identifies missing and unknown categories', () => {
        expect(isUnknownDistributionCategory('None')).toBeTrue();
        expect(isUnknownDistributionCategory('none')).toBeTrue();
        expect(isUnknownDistributionCategory('null')).toBeTrue();
        expect(isUnknownDistributionCategory('Unknown')).toBeTrue();
        expect(isUnknownDistributionCategory('')).toBeTrue();
        expect(isUnknownDistributionCategory(null)).toBeTrue();
        expect(isUnknownDistributionCategory(undefined)).toBeTrue();
        expect(isUnknownDistributionCategory('<20')).toBeFalse();
        expect(isUnknownDistributionCategory('45-49')).toBeFalse();
    });

    it('formats unknown categories as Unknown and preserves age bins', () => {
        expect(formatDistributionCategory('None')).toBe('Unknown');
        expect(formatDistributionCategory('')).toBe('Unknown');
        expect(formatDistributionCategory(' <20 ')).toBe('<20');
        expect(formatDistributionCategory('90+')).toBe('90+');
    });

    it('sorts age bins chronologically with <20 first and Unknown last', () => {
        const input: CohortTraitCounts[] = [
            { category: '90+', counts: 2, percentage: 10 },
            { category: 'None', counts: 3, percentage: 15 },
            { category: '45-49', counts: 5, percentage: 25 },
            { category: '<20', counts: 4, percentage: 20 },
            { category: '20-24', counts: 6, percentage: 30 },
        ];

        const normalized = normalizeDistributionEntries(input);

        expect(normalized.map((entry) => entry.label)).toEqual([
            '<20',
            '20-24',
            '45-49',
            '90+',
            'Unknown',
        ]);
        expect(normalized[normalized.length - 1].isUnknown).toBeTrue();
        expect(normalized[0].isUnknown).toBeFalse();
    });

    it('sorts numeric ages numerically and merges duplicate unknown categories', () => {
        const input: CohortTraitCounts[] = [
            { category: '100', counts: 1, percentage: 10 },
            { category: 'None', counts: 2, percentage: 20 },
            { category: '5', counts: 3, percentage: 30 },
            { category: 'Unknown', counts: 1, percentage: 10 },
            { category: '18', counts: 3, percentage: 30 },
        ];

        const normalized = normalizeDistributionEntries(input);

        expect(normalized.map((entry) => entry.label)).toEqual(['5', '18', '100', 'Unknown']);
        const unknown = normalized[normalized.length - 1];
        expect(unknown.counts).toBe(3);
        expect(unknown.percentage).toBe(30);
    });
});

describe('DistributionGraphComponent', () => {
    let fixture: ComponentFixture<DistributionGraphComponent>;
    let component: DistributionGraphComponent;

    const mockLayoutService = {
        config: {
            darkMode: signal(false),
            theme: signal('light'),
        },
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DistributionGraphComponent],
            providers: [
                { provide: LayoutService, useValue: mockLayoutService },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(DistributionGraphComponent);
        component = fixture.componentInstance;
    });

    afterEach(() => {
        fixture.destroy();
    });

    it('renders sorted age bins with Unknown labeled and styled distinctly', () => {
        const data: CohortTraitCounts[] = [
            { category: 'None', counts: 1, percentage: 20 },
            { category: '90+', counts: 1, percentage: 20 },
            { category: '<20', counts: 3, percentage: 60 },
        ];

        fixture.componentRef.setInput('data', data);
        fixture.detectChanges();

        const chart = component.chart();
        expect(chart).toBeDefined();
        expect(chart?.data.labels).toEqual(['<20', '90+', 'Unknown']);
        expect(chart?.data.datasets[0].data).toEqual([3, 1, 1]);

        const bgColors = chart?.data.datasets[0].backgroundColor as string[];
        expect(bgColors.length).toBe(3);
        expect(bgColors[0]).toBe(bgColors[1]);
        expect(bgColors[2]).not.toBe(bgColors[0]);

        const tooltipLabel = (chart?.options.plugins?.tooltip?.callbacks as any)?.label;
        expect(tooltipLabel({ dataIndex: 0, parsed: { y: 3 } })).toBe('3 cases (60.0%)');
        expect(tooltipLabel({ dataIndex: 2, parsed: { y: 1 } })).toBe('1 case (20.0%)');

        expect(component.exportData()).toEqual([
            { category: '<20', counts: 3, percentage: 60 },
            { category: '90+', counts: 1, percentage: 20 },
            { category: 'Unknown', counts: 1, percentage: 20 },
        ]);
    });

    it('renders empty state when no distribution entries exist', () => {
        fixture.componentRef.setInput('data', []);
        fixture.detectChanges();

        expect(component.chart()).toBeUndefined();
        expect(fixture.nativeElement.textContent).toContain('No distribution data available.');
    });
});
