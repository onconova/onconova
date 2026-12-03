import { Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { ChartModule } from 'primeng/chart';

import { CohortTraitCounts } from 'onconova-api-client';
import { CohortGraphsContextMenu } from '../graph-context-menu/graph-context-menu.component';
import { Chart } from 'chart.js';
import { LayoutService } from 'src/app/core/layout/app.layout.service';

export interface FormattedDistributionEntry {
    label: string;
    counts: number;
    percentage: number;
    isUnknown: boolean;
}

export function isUnknownDistributionCategory(category: string | null | undefined): boolean {
    const normalized = category?.trim().toLowerCase() ?? '';
    return normalized === '' || normalized === 'none' || normalized === 'null' || normalized === 'unknown';
}

export function formatDistributionCategory(category: string | null | undefined): string {
    return isUnknownDistributionCategory(category) ? 'Unknown' : String(category).trim();
}

function getCategorySortKey(category: string): [number, number, string] {
    if (isUnknownDistributionCategory(category)) {
        return [2, Number.POSITIVE_INFINITY, category];
    }
    const trimmed = category.trim();
    const upperBoundMatch = /^<\s*(\d+(?:\.\d+)?)$/.exec(trimmed);
    if (upperBoundMatch) {
        return [0, Number(upperBoundMatch[1]), trimmed];
    }
    const leadingNumberMatch = /^(\d+(?:\.\d+)?)/.exec(trimmed);
    if (leadingNumberMatch) {
        return [1, Number(leadingNumberMatch[1]), trimmed];
    }
    return [1, Number.POSITIVE_INFINITY, trimmed];
}

export function normalizeDistributionEntries(data: CohortTraitCounts[]): FormattedDistributionEntry[] {
    const grouped = new Map<string, FormattedDistributionEntry>();
    const sorted = [...data].sort((a, b) => {
        const [groupA, numA, textA] = getCategorySortKey(a.category ?? '');
        const [groupB, numB, textB] = getCategorySortKey(b.category ?? '');
        if (groupA !== groupB) {
            return groupA - groupB;
        }
        if (numA !== numB) {
            return numA - numB;
        }
        return textA.localeCompare(textB);
    });

    for (const entry of sorted) {
        const isUnknown = isUnknownDistributionCategory(entry.category);
        const label = formatDistributionCategory(entry.category);
        const existing = grouped.get(label);
        if (existing) {
            existing.counts += entry.counts;
            existing.percentage = Math.round((existing.percentage + entry.percentage) * 10000) / 10000;
        } else {
            grouped.set(label, {
                label,
                counts: entry.counts,
                percentage: entry.percentage,
                isUnknown,
            });
        }
    }

    return Array.from(grouped.values());
}

@Component({
    imports: [
        CohortGraphsContextMenu,
        ChartModule,
    ],
    selector: 'onconova-distribution-graph',
    template: `
    <div class="chart-container" style="height: {{height()}}; width: {{width()}}">
        @if (data().length === 0) {
            <div class="text-muted text-sm py-4 text-center">No distribution data available.</div>
        } @else {
            <canvas #histogramCanvas></canvas>
            @if (chart(); as chartInstance) {
                <onconova-cohort-graph-context-menu [target]="histogramCanvas" [chart]="chartInstance" [data]="exportData()"/>
            }
        }
    </div>`
})
export class DistributionGraphComponent {
    
    readonly #layoutService = inject(LayoutService);

    public data = input.required<CohortTraitCounts[]>()
    public height = input<string>('15rem')
    public width = input<string>('100%')
    public legendPosition = input<"left" | "right" | "bottom" | "top" | "center" | "chartArea">('top')

    public chartRef = viewChild<ElementRef<HTMLCanvasElement>>('histogramCanvas');
    public chart = signal<Chart | undefined>(undefined);
    public exportData = computed<CohortTraitCounts[]>(() =>
        normalizeDistributionEntries(this.data()).map((entry) => ({
            category: entry.label,
            counts: entry.counts,
            percentage: entry.percentage,
        }))
    );

    #initChart = effect((onCleanup) => {
        // React to changes in the overall theme settings
        const isDarkMode = this.#layoutService.config.darkMode();
        this.#layoutService.config.theme();

        const entries = normalizeDistributionEntries(this.data());
        const canvas = this.chartRef()?.nativeElement;

        if (!canvas || entries.length === 0) {
            this.chart.set(undefined);
            return;
        }

        const documentStyle = getComputedStyle(document.documentElement);
        const textColorSecondary = documentStyle.getPropertyValue('--p-text-muted-color');
        const surfaceBorder = documentStyle.getPropertyValue('--p-content-border-color');
        const primaryBarColor = documentStyle.getPropertyValue('--p-primary-500-semitransparent') || 'rgba(59, 130, 246, 0.6)';
        const unknownBarColor = isDarkMode ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.45)';

        const categories = entries.map((entry) => entry.label);
        const values = entries.map((entry) => entry.counts);
        const barColors = entries.map((entry) => entry.isUnknown ? unknownBarColor : primaryBarColor);

        const chartInstance = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: categories,
                datasets: [
                    {
                        data: values,
                        backgroundColor: barColors,
                    },
                ]
            },
            options: {
                plugins: {
                    legend: {
                        display: false,
                        position: this.legendPosition(),
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const entry = entries[context.dataIndex];
                                if (!entry) {
                                    return `${context.parsed.y} cases`;
                                }
                                const unit = entry.counts === 1 ? 'case' : 'cases';
                                const percentage = Number.isFinite(entry.percentage)
                                    ? ` (${entry.percentage.toFixed(1)}%)`
                                    : '';
                                return `${entry.counts} ${unit}${percentage}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                        display: true,
                        text: 'Age (years)',
                        color: textColorSecondary,
                        },
                        ticks: {
                            color: textColorSecondary,
                            padding: 10.
                        },
                        grid: {
                            color: surfaceBorder,
                            drawTicks: false,
                        },
                        min: 0, 
                    },
                    y: {
                        title: {
                        display: true,
                        text: 'Cases',
                        color: textColorSecondary
                        },
                        ticks: {
                            color: textColorSecondary,
                            padding: 10.,
                            precision: 0,
                        },
                        grid: {
                            color: surfaceBorder,
                            drawTicks: false,
                        },
                        min: 0, 
                        max: Math.max(...values) + 1   
                    }
                }
            }
        });
        this.chart.set(chartInstance);
        onCleanup(() => {
            chartInstance.destroy();
            if (this.chart() === chartInstance) {
                this.chart.set(undefined);
            }
        });
    });

}
