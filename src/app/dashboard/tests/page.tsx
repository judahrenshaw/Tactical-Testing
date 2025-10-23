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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FileUp, MoreHorizontal, Upload } from 'lucide-react';
import type { Test, TestSection, User } from '@/app/lib/types';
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
  onImport: (tests: (Omit<Test, 'id'> & { id?: string })[]) => void;
  existingTests: Test[];
}) {
  const { toast, toasts } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const parseCSV = (csvText: string): { tests: (Omit<Test, 'id'> & { id?: string })[], skippedRows: number, reason: string } => {
    const lines = csvText.trim().split(/\r\n|\n/);
    if (lines.length < 2) return { tests: [], skippedRows: 0, reason: "File is empty or contains only a header." };
    
    // Create a mapping from various possible header names to a canonical name
    const headerSynonyms: Record<string, keyof Test & keyof TestSection | 'correctAnswer'> = {
        'bookid': 'bookId',
        'book_id': 'bookId',
        'testnumber': 'testNumber',
        'test_number': 'testNumber',
        'version': 'version',
        'section': 'name',
        'timeinminutes': 'timeInMinutes',
        'sectiontime': 'timeInMinutes',
        'section_time': 'timeInMinutes',
        'correctanswer': 'correctAnswer',
        'correct_answer': 'correctAnswer'
    };

    const originalHeaders = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const headerMap: Record<string, number> = {};
    
    originalHeaders.forEach((header, index) => {
        const normalizedHeader = header.toLowerCase().replace(/ /g, '_');
        const canonicalName = headerSynonyms[normalizedHeader];
        if (canonicalName) {
            headerMap[canonicalName] = index;
        }
    });

    const requiredCanonicalHeaders = ['bookId', 'testNumber', 'name', 'correctAnswer'];
    const missingHeaders = requiredCanonicalHeaders.filter(h => headerMap[h] === undefined);

    if (missingHeaders.length > 0) {
        const reason = `CSV is missing required headers. Could not find a column for: ${missingHeaders.join(', ')}.`;
        toast({ variant: 'destructive', title: 'Import Failed', description: reason });
        return { tests: [], skippedRows: lines.length - 1, reason };
    }
    
    const testsMap = new Map<string, (Omit<Test, 'id'> & { id?: string })>();
    let skippedRowCount = 0;
    let skipReason = '';

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) {
            skippedRowCount++;
            skipReason = 'Empty line found.';
            continue;
        };
        const data = line.split(',').map(d => d.trim().replace(/"/g, ''));

        const bookId = data[headerMap.bookId];
        const testNumberStr = data[headerMap.testNumber];
        const sectionName = data[headerMap.name];
        const correctAnswer = data[headerMap.correctAnswer];
        const timeInMinutesStr = headerMap.timeInMinutes !== undefined ? data[headerMap.timeInMinutes] : undefined;

        if (!bookId || !testNumberStr || !sectionName) {
            skippedRowCount++;
            skipReason = `A required field (book_id, test_number, or section) was empty in row ${i + 1}.`;
            continue;
        }
        
        const testNumber = parseInt(testNumberStr, 10);
        if (isNaN(testNumber)) {
            skippedRowCount++;
            skipReason = `Invalid number format for test_number in row ${i + 1}.`;
            continue;
        }

        const timeInMinutes = timeInMinutesStr ? parseInt(timeInMinutesStr, 10) : 0;
         if (isNaN(timeInMinutes) && timeInMinutesStr) {
            skippedRowCount++;
            skipReason = `Invalid number format for time field in row ${i + 1}.`;
            continue;
        }

        const testMapKey = `${bookId}_${testNumber}`;
        const existingTest = existingTests.find(t => t.bookId === bookId && t.testNumber === testNumber);

        // 1. Find or create the test.
        if (!testsMap.has(testMapKey)) {
            const baseTest = existingTest 
            ? { ...JSON.parse(JSON.stringify(existingTest)) } // Deep copy to avoid mutation issues
            : {
                title: `Imported - ${bookId}`,
                bookId,
                testNumber,
                version: (headerMap.version !== undefined && data[headerMap.version]) || '0.0.1',
                importedBy: '', // Will be set later
                importedAt: '', // Will be set later
                sections: [],
              };
            testsMap.set(testMapKey, baseTest);
        }
        const currentTest = testsMap.get(testMapKey)!;

        // 2. Find or create the section within the test.
        let currentSection = currentTest.sections.find(s => s.name.toLowerCase() === sectionName.toLowerCase());
        if (!currentSection) {
            const existingSection = existingTest?.sections.find(s => s.name.toLowerCase() === sectionName.toLowerCase());
            currentSection = {
                id: sectionName, // Using name as ID for simplicity
                name: sectionName,
                questionCount: existingSection?.questionCount || 0,
                timeInMinutes: timeInMinutes > 0 ? timeInMinutes : (existingSection?.timeInMinutes || 0),
                answerChoices: existingSection?.answerChoices || ['A', 'B', 'C', 'D', 'E'].slice(0, sectionName === 'Math' ? 5 : 4),
                answers: existingSection?.answers || [],
            };
            currentTest.sections.push(currentSection);
        }

        // Update section time if a new valid time is found and current time is 0
        if (timeInMinutes > 0 && currentSection.timeInMinutes === 0) {
            currentSection.timeInMinutes = timeInMinutes;
        }

        // 3. If there's a correct answer in this row, add it.
        if (correctAnswer) {
            // To prevent duplicates on re-upload, we only add if it's not already there.
            // This is a simple check; a more complex app might need to clear answers first.
            if (!currentSection.answers.includes(correctAnswer)) {
                currentSection.answers.push(correctAnswer);
            }
        }
    }
    
    // Final pass to set question counts based on the answers collected
    for (const test of testsMap.values()) {
        for(const section of test.sections) {
            section.questionCount = section.answers.length;
        }
    }

    return { tests: Array.from(testsMap.values()), skippedRows: skippedRowCount, reason: skipReason };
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
        const { tests: testsToImport, skippedRows, reason } = parseCSV(text);

        if (testsToImport.length > 0) {
            onImport(testsToImport);
            let description = `${testsToImport.length} test book(s) have been processed.`;
            if (skippedRows > 0) {
              description += ` ${skippedRows} rows were skipped. Reason: ${reason}`;
            }
            toast({
              title: 'Import Successful',
              description,
            });
            onOpenChange(false);
            setFile(null);
        } else {
             if (!toasts.some(t => t.variant === 'destructive' && t.title === 'Import Failed')) {
                toast({
                    variant: 'destructive',
                    title: 'Import Failed',
                    description: reason || 'No valid test data could be parsed from the file.',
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

function DeleteTestDialog({
  test,
  open,
  onOpenChange,
  onDelete,
}: {
  test: Test | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (testId: string) => void;
}) {
  if (!test) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the test{' '}
            <span className="font-semibold">{test.title} (Test {test.testNumber})</span> and all of its associated sections and attempts.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => onDelete(test.id)}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function TestDetailsDialog({
    test,
    open,
    onOpenChange,
  }: {
    test: Test | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) {
    if (!test) return null;
  
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Test Details: {test.title} - Test {test.testNumber}</DialogTitle>
            <DialogDescription>
              Viewing the raw data for the selected test as it exists in the database.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto rounded-md bg-muted p-4">
            <pre className="text-xs">{JSON.stringify(test, null, 2)}</pre>
          </div>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

export default function TestsPage() {
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState<Test | null>(null);
  const [testToView, setTestToView] = useState<Test | null>(null);
  const { user } = useAuth();
  const { tests, isLoading, addOrUpdateTests, deleteTest } = useTests();

  const handleImport = (testsToImport: (Omit<Test, 'id'> & { id?: string })[]) => {
    if (user) {
      addOrUpdateTests(testsToImport, user);
    } else {
      console.error("Cannot import: User is not authenticated.");
    }
  };

  const handleDeleteClick = (test: Test) => {
    setTestToDelete(test);
  };
  
  const handleViewDetailsClick = (test: Test) => {
    setTestToView(test);
  }

  const confirmDelete = (testId: string) => {
    deleteTest(testId);
    setTestToDelete(null);
  };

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
                          <Badge key={section.id} variant="secondary">
                            {section.name}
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
                          <DropdownMenuItem onClick={() => handleViewDetailsClick(test)}>
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            onClick={() => handleDeleteClick(test)}
                          >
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
        onImport={handleImport}
        existingTests={tests}
      />
      <DeleteTestDialog
        test={testToDelete}
        open={!!testToDelete}
        onOpenChange={() => setTestToDelete(null)}
        onDelete={confirmDelete}
      />
       <TestDetailsDialog
        test={testToView}
        open={!!testToView}
        onOpenChange={() => setTestToView(null)}
      />
    </div>
  );
}
