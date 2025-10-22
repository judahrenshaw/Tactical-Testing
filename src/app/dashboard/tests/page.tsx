'use client';

import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { FileUp, MoreHorizontal, Upload } from 'lucide-react';
import type { Test } from '@/app/lib/types';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useState, useRef, ChangeEvent } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useTests } from '@/hooks/use-tests';
import { Skeleton } from '@/components/ui/skeleton';

function ImportTestDialog({
  open,
  onOpenChange,
  onImport,
  existingTests,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (tests: Test[]) => void;
  existingTests: Test[];
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const parseCSV = (csvText: string): Test[] => {
    const lines = csvText.trim().split(/\r\n|\n/);
    if (lines.length < 2) return [];

    const headers = lines[0].toLowerCase().split(',').map(h => h.trim());
    const headerMap = {
        bookId: headers.indexOf('book_id'),
        testNumber: headers.indexOf('test_number'),
        version: headers.indexOf('version'),
        section: headers.indexOf('section'),
    };
    
    if (headerMap.bookId === -1 || headerMap.testNumber === -1 || headerMap.section === -1) {
        toast({
            variant: 'destructive',
            title: 'Import Failed',
            description: "CSV must contain 'book_id', 'test_number', and 'section' headers.",
        });
        return [];
    }

    const testDataMap: Record<string, Omit<Test, 'id' | 'title'>> = {};

    // Pre-populate with existing tests to merge correctly
    existingTests.forEach(test => {
        const mapKey = `${test.bookId}_${test.testNumber}`;
        testDataMap[mapKey] = { ...test };
    });


    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const data = line.split(',').map(d => d.trim());
        
        const bookId = data[headerMap.bookId];
        const testNumberStr = data[headerMap.testNumber];
        const sectionName = data[headerMap.section];
        
        if (!bookId || !testNumberStr || !sectionName) continue;

        const testNumber = parseInt(testNumberStr, 10);
        const version = data[headerMap.version] || '0.0.1';
        
        const mapKey = `${bookId}_${testNumber}`;

        if (!testDataMap[mapKey]) {
            testDataMap[mapKey] = {
                bookId,
                testNumber,
                version,
                sections: [],
                importedBy: user?.id || 'unknown',
                importedAt: new Date().toISOString(),
            };
        }

        // Merge sections, avoiding duplicates
        const currentSections = new Set(testDataMap[mapKey].sections);
        currentSections.add(sectionName);
        testDataMap[mapKey].sections = Array.from(currentSections);
        
        // Update version and import details if new data is present
        testDataMap[mapKey].version = version;
        testDataMap[mapKey].importedBy = user?.id || 'unknown';
        testDataMap[mapKey].importedAt = new Date().toISOString();
    }

    return Object.values(testDataMap).map(data => ({
        ...data,
        id: `test_${data.bookId}_${data.testNumber}`,
        title: `Imported - ${data.bookId}`,
    }));
  };

  const handleImport = () => {
    if (!file) {
      toast({
        variant: 'destructive',
        title: 'No file selected',
        description: 'Please choose a CSV file to import.',
      });
      return;
    }

    setIsParsing(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const allTestsData = parseCSV(text);
        
        // We only need to pass the tests that were actually in the CSV for update
        const csvKeys = new Set<string>();
        const lines = text.trim().split(/\r\n|\n/).slice(1);
        const headers = text.trim().split(/\r\n|\n/)[0].toLowerCase().split(',').map(h => h.trim());
        const bookIdIndex = headers.indexOf('book_id');
        const testNumberIndex = headers.indexOf('test_number');

        lines.forEach(line => {
            const data = line.split(',').map(d => d.trim());
            const bookId = data[bookIdIndex];
            const testNumber = data[testNumberIndex];
            if (bookId && testNumber) {
                csvKeys.add(`test_${bookId}_${testNumber}`);
            }
        })

        const testsToImport = allTestsData.filter(test => csvKeys.has(test.id));

        if (testsToImport.length > 0) {
            onImport(testsToImport);
            toast({
              title: 'Import Successful',
              description: `${testsToImport.length} test book(s) have been processed.`,
            });
            onOpenChange(false);
            setFile(null);
        } else {
             if (!toast.toasts.some(t => t.variant === 'destructive')) {
                toast({
                    variant: 'destructive',
                    title: 'Import Failed',
                    description: 'No valid test data could be parsed from the file.',
                });
            }
        }
      } catch (error) {
        console.error('Failed to parse CSV:', error);
        toast({
          variant: 'destructive',
          title: 'Import Failed',
          description: 'The selected CSV file could not be parsed. Please check the format.',
        });
      } finally {
        setIsParsing(false);
      }
    };
    reader.onerror = () => {
        toast({
            variant: 'destructive',
            title: 'File Read Error',
            description: 'Could not read the selected file.',
          });
        setIsParsing(false);
    }
    reader.readAsText(file);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import New Test</DialogTitle>
          <DialogDescription>
            Upload a CSV file to add or update test sections, answer keys, and scoring scales.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="test-file">Test CSV File</Label>
            <Input id="test-file" type="file" accept=".csv" onChange={handleFileChange} ref={fileInputRef} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={!file || isParsing}>
            {isParsing ? 'Parsing...' : 'Import'}
            <Upload className="ml-2 h-4 w-4" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function TestsPage() {
  const [isImportOpen, setIsImportOpen] = useState(false);
  const { tests, isLoading, addOrUpdateTests } = useTests();

  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Tests"
        description="Manage and import test data for the platform."
        actions={
          <Button onClick={() => setIsImportOpen(true)} disabled={isLoading}>
            <FileUp className="mr-2 h-4 w-4" /> Import New Test
          </Button>
        }
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Imported Tests</CardTitle>
            <CardDescription>
              A list of all tests available on the platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
                <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Test No.</TableHead>
                  <TableHead>Book ID</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Sections</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tests.map((test) => (
                  <TableRow key={test.id}>
                    <TableCell className="font-medium">{test.title}</TableCell>
                    <TableCell>{test.testNumber}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{test.bookId}</Badge>
                    </TableCell>
                    <TableCell>{test.version}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {test.sections.map((section) => (
                          <Badge key={section} variant="secondary">
                            {section}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            aria-haspopup="true"
                            size="icon"
                            variant="ghost"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Edit</DropdownMenuItem>
                          <DropdownMenuItem>View Details</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10">
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>
      </div>
      <ImportTestDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImport={addOrUpdateTests}
        existingTests={tests}
      />
    </div>
  );
}
